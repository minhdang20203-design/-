# 進化方程式 · Evolution Formula

A 3D racing web app where cars teach themselves to drive. Draw a track with your finger, watch a population of 40 drivers learn it generation by generation (12 are shown on track), test them on tracks they have never seen, then race the AI yourself.

**Play:** https://minhdang20203-design.github.io/-/

## How the learning works

- Each car is driven by a small neural network: 8 inputs (7 distance sensors and speed), 8 hidden neurons, 2 outputs (steering and throttle), 90 parameters in total.
- A genetic algorithm trains it. Cars that go further and faster score higher, the best are kept, and the rest are bred and mutated.
- No labelled data is used. This approach is called neuroevolution.

## Results

Trained for 40 generations, repeated 10 times, then tested on 5 unseen tracks (finishing 2 laps counts as a pass):

| Trained on | Unseen tracks completed (average) |
|---|---|
| Untrained | 0.0 / 5 |
| Oval only | 0.0 / 5 |
| Coast only | 3.4 / 5 |
| Hairpin only | 3.6 / 5 |
| All three | 3.4 / 5 |

A network that only practised the oval mastered it but failed every new track, a clear case of overfitting.

## Files

- `index.html`: the complete app in one file
- `src/`: readable source (`sim.js` holds the track, physics, network and genetic algorithm); run `python3 build.py` inside `src` to rebuild

Built with Claude. Uses [three.js](https://threejs.org) (MIT).
