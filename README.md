# Genetic Vehicles 3D

A browser-based genetic algorithm simulation where open-ended 3D vehicles evolve chassis structures, wheel placement, wheel size, and motor speed to travel as far as they can.

![Genetic Vehicles 3D running](assets/screenshot.png)

## How it works

- Each genome encodes chassis nodes, structural struts, wheel nodes, wheel radii, and motor speeds.
- Vehicles are simulated as connected point masses with distance constraints.
- Locomotion comes from driven wheels turning against the ground. There are no sine-wave muscles.
- Fitness is distance travelled during one generation.
- Selection uses elitism plus tournament selection. Children are made with crossover and mutation, including stronger structural changes: adding/removing chassis or wheel nodes, rewiring struts, moving wheels, changing wheel size, and changing motor speed.

## Controls

- Watch the population race in real time, or turn visuals off to run generations as fast as possible.
- Set population size, generation length, mutation rate, and completion criteria.
- Completion can be based on target distance, maximum generations, or stagnant generations.
- Add walls and boulders to the track to make the environment harder.
- Use **Show best vehicle** to inspect the best evolved vehicle, then **Exit best view** to return to the population.

## Run locally

Serve the folder with any static file server, for example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## GitHub Pages

This repository is ready for GitHub Pages from the repository root. In GitHub, open **Settings > Pages**, choose **Deploy from a branch**, select the `master` branch and `/ (root)`, then save.
