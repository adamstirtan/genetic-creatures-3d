# Genetic Creatures 3D

A browser-based genetic algorithm simulation where open-ended 3D creatures evolve body structures and sine-wave muscle patterns to travel as far as they can.

![Genetic Creatures 3D running](assets/screenshot.png)

<video src="assets/demo.mp4" controls muted loop playsinline width="100%"></video>

[Watch the demo video](assets/demo.mp4)

## How it works

- Each genome encodes body nodes, links between nodes, and muscle timing for selected links.
- Creatures are simulated as connected point masses with distance constraints.
- Muscle links change length with sine waves, which makes the creatures crawl, flop, roll, and occasionally discover surprisingly effective gaits.
- Fitness is distance travelled during one generation.
- Selection uses elitism plus tournament selection. Children are made with crossover and mutation, including stronger structural changes: adding/removing body nodes, rewiring links, moving nodes, and occasional fresh body plans to keep the population varied.

## Controls

- Watch the population race in real time, or turn visuals off to run generations as fast as possible.
- Set population size, generation length, mutation rate, and completion criteria.
- Completion can be based on target distance, maximum generations, or stagnant generations.
- Add walls and boulders to the track to make the environment harder.

## Run locally

Serve the folder with any static file server, for example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## GitHub Pages

This repository is ready for GitHub Pages from the repository root. In GitHub, open **Settings > Pages**, choose **Deploy from a branch**, select the main branch and `/ (root)`, then save.
