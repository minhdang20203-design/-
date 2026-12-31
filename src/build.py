p=open('page.html').read();t=open('three.min.js').read().replace('</script','<\\/script');s=open('sim.js').read().replace("if (typeof module !== 'undefined') module.exports = Evo;",'')
p=p.replace('/*THREE*/',t,1).replace('/*SIM*/',s,1);open('../index.html','w').write(p);print(len(p)//1024,'KB')
