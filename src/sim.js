// 進化方程式：賽道、車輛物理、神經網路與基因演算法。沒有畫面相依，可在 Node 測試。
const Evo = (() => {
  const W = 100, H = 130, HW = 4.6, DT = 1 / 40, VMAX = 36, RAYS = [-1.35, -0.8, -0.35, 0, 0.35, 0.8, 1.35], RMAX = 42;
  const NI = RAYS.length + 1, NH = 8, NO = 2, NW = (NI + 1) * NH + (NH + 1) * NO;
  function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.n = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(6.283185 * f()); return f; }

  function resample(p, n) {
    const c = p.concat([p[0]]), d = [0];
    for (let i = 1; i < c.length; i++) d.push(d[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    const L = d[d.length - 1], o = []; let j = 0;
    for (let i = 0; i < n; i++) { const t = (L * i) / n; while (d[j + 1] < t) j++; const u = (t - d[j]) / (d[j + 1] - d[j] || 1); o.push([c[j][0] + (c[j + 1][0] - c[j][0]) * u, c[j][1] + (c[j + 1][1] - c[j][1]) * u]); }
    return { pts: o, len: L };
  }
  const minRadius = (p) => { let m = 1e9; const n = p.length; for (let i = 0; i < n; i++) { const a = p[(i + n - 3) % n], b = p[i], c = p[(i + 3) % n]; const x = Math.hypot(b[0] - a[0], b[1] - a[1]), y = Math.hypot(c[0] - b[0], c[1] - b[1]), z = Math.hypot(c[0] - a[0], c[1] - a[1]); const s = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (s > 1e-6) m = Math.min(m, (x * y * z) / (2 * s)); } return m; };

  // 把手繪線條變成封閉、平滑、可行駛的賽道
  function makeTrack(raw, name) {
    if (!raw || raw.length < 8) return null;
    let p = resample(raw, 160).pts;
    const fit = (q) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of q) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const m = HW + 4, s = Math.min((W - 2 * m) / (c - a || 1), (H - 2 * m) / (d - b || 1)); return q.map(([x, y]) => [W / 2 + (x - (a + c) / 2) * s, H / 2 + (y - (b + d) / 2) * s]); };
    p = fit(p);
    for (let k = 0; k < 260; k++) {
      const n = p.length; p = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return [q[0] * 0.5 + (a[0] + b[0]) * 0.25, q[1] * 0.5 + (a[1] + b[1]) * 0.25]; });
      if (k > 5 && k % 5 === 0) { p = fit(resample(p, 160).pts); if (minRadius(p) > HW * 1.55) break; }
    }
    let { len } = resample(p, 10); const N = Math.max(120, Math.round(len / 1.2)); const r = resample(p, N); p = r.pts; len = r.len;
    if (len < 130) return null;
    const tan = p.map((q, i) => { const a = p[(i + N - 1) % N], b = p[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    // 從最直的一段起跑
    let best = 0, bs = 1e9; for (let i = 0; i < N; i++) { let s = 0; for (let k = -4; k < 14; k++) { const a = tan[(i + k + N) % N], b = tan[(i + k + 1 + N) % N]; s += Math.abs(a[0] * b[1] - a[1] * b[0]); } if (s < bs) { bs = s; best = i; } }
    p = p.slice(best).concat(p.slice(0, best)); const tn = tan.slice(best).concat(tan.slice(0, best));
    // 距離場：每格存放到中心線的距離
    const C = 1, gw = W / C + 1, gh = H / C + 1, sdf = new Float32Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 1e9; for (let i = 0; i < N; i++) { const dx = p[i][0] - x * C, dy = p[i][1] - y * C, d = dx * dx + dy * dy; if (d < m) m = d; } sdf[y * gw + x] = Math.sqrt(m); }
    const dist = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return 99; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * gw + i; return (sdf[k] * (1 - u) + sdf[k + 1] * u) * (1 - v) + (sdf[k + gw] * (1 - u) + sdf[k + gw + 1] * u) * v; };
    return { name: name || '', p, tan: tn, N, len, ds: len / N, dist };
  }

  const car = (t, lane = 0) => { const [x, y] = t.p[0], [a, b] = t.tan[0]; return { x: x - b * lane, y: y + a * lane, h: Math.atan2(b, a), v: 0, i: 0, prog: 0, mark: 0, markT: 0, time: 0, laps: 0, lapT: 0, best: 0, dead: false, done: false, steer: 0, thr: 0, ray: new Float32Array(RAYS.length) }; };
  function sense(t, c) { for (let k = 0; k < RAYS.length; k++) { const a = c.h + RAYS[k], ca = Math.cos(a), sa = Math.sin(a); let d = 0; for (let s = 0; s < 14; s++) { const f = HW - t.dist(c.x + ca * d, c.y + sa * d); if (f < 0.15) break; d += f * 0.95 + 0.1; if (d > RMAX) { d = RMAX; break; } } c.ray[k] = d; } }
  function step(t, c, steer, thr) {
    c.steer += (Math.max(-1, Math.min(1, steer)) - c.steer) * 0.35; c.thr = Math.max(-1, Math.min(1, thr));
    c.v += (c.thr > 0 ? c.thr * 20 : c.thr * 34) * DT - c.v * c.v * 0.0125 * DT; c.v = Math.max(0, Math.min(VMAX, c.v));
    c.h += c.steer * Math.min(c.v * 0.16, 30 / Math.max(c.v, 1)) * DT; c.x += Math.cos(c.h) * c.v * DT; c.y += Math.sin(c.h) * c.v * DT; c.time += DT;
    let bi = c.i, bd = 1e9; for (let k = -3; k <= 5; k++) { const i = (c.i + k + t.N) % t.N, d = (t.p[i][0] - c.x) ** 2 + (t.p[i][1] - c.y) ** 2; if (d < bd) { bd = d; bi = i; } }
    let di = bi - c.i; if (di > t.N / 2) di -= t.N; if (di < -t.N / 2) di += t.N; c.i = bi; c.prog += di * t.ds;
    const L = Math.floor(c.prog / t.len + 1e-6); if (L > c.laps) { const lt = c.time - c.lapT; c.best = c.best ? Math.min(c.best, lt) : lt; c.last = lt; c.lapT = c.time; c.laps = L; }
    return Math.sqrt(bd) > HW - 0.7;
  }
  // 神經網路：8 個輸入 → 8 個隱藏神經元（tanh）→ 轉向、油門
  const hid = new Float32Array(NH), out = new Float32Array(NO), inp = new Float32Array(NI);
  function think(w, c) {
    for (let k = 0; k < RAYS.length; k++) inp[k] = c.ray[k] / RMAX * 2 - 0.6; inp[NI - 1] = c.v / VMAX * 2 - 1; let q = 0;
    for (let j = 0; j < NH; j++) { let s = w[q++]; for (let i = 0; i < NI; i++) s += w[q++] * inp[i]; hid[j] = Math.tanh(s); }
    for (let o = 0; o < NO; o++) { let s = w[q++]; for (let j = 0; j < NH; j++) s += w[q++] * hid[j]; out[o] = Math.tanh(s); }
    return { inp, hid, out };
  }
  const LAPS = 2;
  function drive(t, w, c, limit) {
    if (c.dead || c.done) return; sense(t, c); const o = think(w, c).out;
    if (step(t, c, o[0], o[1] + 0.5)) { c.dead = true; c.why = 'wall'; return; }
    if (c.prog > c.mark + 5) { c.mark = c.prog; c.markT = c.time; } else if (c.time - c.markT > 2.2) { c.dead = true; c.why = 'slow'; return; }
    if (c.laps >= LAPS) c.done = true; else if (c.time > limit) { c.dead = true; c.why = 'time'; }
  }
  const limitOf = (t) => 8 + (t.len * LAPS) / 9;
  const fit = (t, c) => c.prog / t.len + (c.done ? (limitOf(t) - c.time) / limitOf(t) * 6 : 0);
  function run(t, w, trace) { const c = car(t), L = limitOf(t); let k = 0; while (!c.dead && !c.done) { drive(t, w, c, L); if (trace && k++ % 3 === 0) trace.push([c.x, c.y, c.v]); } return c; }
  const fresh = (r) => Float32Array.from({ length: NW }, () => r.n() * 0.5);
  // 基因演算法：保留最好的，其餘由較好的父母交配並突變
  function breed(pop, f, r, gen) {
    const n = pop.length, o = f.map((v, i) => i).sort((a, b) => f[b] - f[a]), next = [], from = [], K = Math.max(6, n >> 2), sg = Math.max(0.12, 0.55 * Math.pow(0.965, gen));
    for (let i = 0; i < 3; i++) { next.push(pop[o[i]].slice()); from.push(i); }
    const pick = () => o[Math.min((r() * K) | 0, (r() * K) | 0)];
    while (next.length < n) { if (next.length > n - 3) { next.push(fresh(r)); from.push(-1); continue; } const pa = pick(), a = pop[pa], b = pop[pick()], c = new Float32Array(NW), x = r() < 0.5, m = 0.06 + r() * 0.2; for (let i = 0; i < NW; i++) { c[i] = x && r() < 0.35 ? b[i] : a[i]; if (r() < m) c[i] += r.n() * sg; } next.push(c); from.push(o.indexOf(pa)); }
    return { pop: next, from, order: o };
  }
  const poly = (f, n = 120) => Array.from({ length: n }, (_, i) => f((i / n) * 6.283185));
  const blob = (s, k = 5, a = 0.4) => { const r = rng(s), c = Array.from({ length: k }, (_, i) => [r() * 6.28, a * r() / (1 + i * 0.35)]); return poly((t) => { let q = 1; c.forEach(([ph, am], i) => { q += am * Math.sin((i + 2) * t + ph); }); return [q * Math.cos(t), 1.3 * q * Math.sin(t)]; }); };
  const cr = (pts) => { const o = [], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n]; for (let k = 0; k < 12; k++) { const t = k / 12, u = t * t, v = u * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); } } return o; };
  const TRAIN = [['海岸', cr([[10, 20], [45, 8], [85, 18], [88, 45], [60, 52], [62, 75], [90, 88], [82, 118], [45, 122], [30, 100], [38, 72], [12, 58]])], ['髮夾', cr([[12, 12], [86, 12], [88, 34], [40, 42], [40, 58], [88, 66], [88, 90], [60, 100], [58, 120], [14, 120], [10, 70]])], ['橢圓', poly((t) => [Math.cos(t), 1.35 * Math.sin(t)])]];
  const TEST = [['測試 A', cr([[15, 15], [50, 25], [85, 12], [90, 55], [65, 70], [88, 100], [70, 120], [40, 105], [12, 118], [25, 80], [10, 50]])], ['測試 B', blob(11, 5, 0.55)], ['測試 C', cr([[12, 30], [30, 10], [60, 14], [58, 45], [88, 50], [90, 110], [62, 122], [55, 85], [30, 80], [28, 118], [8, 105]])], ['測試 D', blob(29, 6, 0.6)], ['測試 E', TRAIN[0][1].map(([x, y]) => [-x, y])]];
  const mk = (l) => l.map(([n, p]) => makeTrack(p, n));
  return { W, H, HW, DT, VMAX, RAYS, RMAX, NI, NH, NO, NW, LAPS, rng, makeTrack, car, sense, step, think, drive, limitOf, fit, run, fresh, breed, train: () => mk(TRAIN), test: () => mk(TEST), blob };
})();
if (typeof module !== 'undefined') module.exports = Evo;
