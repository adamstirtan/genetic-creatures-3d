import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const viewport = document.querySelector('#viewport');
const statusEl = document.querySelector('#status');
const statGeneration = document.querySelector('#statGeneration');
const statBest = document.querySelector('#statBest');
const statAverage = document.querySelector('#statAverage');
const statLeader = document.querySelector('#statLeader');
const fastOverlay = document.querySelector('#fastOverlay');
const runButton = document.querySelector('#runButton');
const resetButton = document.querySelector('#resetButton');
const visualMode = document.querySelector('#visualMode');
const populationSizeInput = document.querySelector('#populationSize');
const generationSecondsInput = document.querySelector('#generationSeconds');
const mutationRateInput = document.querySelector('#mutationRate');
const mutationValue = document.querySelector('#mutationValue');
const visualSpeedInput = document.querySelector('#visualSpeed');
const speedValue = document.querySelector('#speedValue');
const targetDistanceInput = document.querySelector('#targetDistance');
const maxGenerationsInput = document.querySelector('#maxGenerations');
const stagnationLimitInput = document.querySelector('#stagnationLimit');
const addBoxButton = document.querySelector('#addBoxButton');
const addSphereButton = document.querySelector('#addSphereButton');
const clearObstaclesButton = document.querySelector('#clearObstaclesButton');
const bestSummary = document.querySelector('#bestSummary');
const showBestButton = document.querySelector('#showBestButton');

const DT = 1 / 60;
const GRAVITY = -9.8;
const MIN_NODES = 5;
const MAX_NODES = 10;
const COLORS = [0x7dd3fc, 0xa7f3d0, 0xfbbf24, 0xf472b6, 0xc4b5fd, 0x93c5fd, 0xfca5a5, 0x86efac];

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0d1220, 35, 120);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
camera.position.set(-8, 7, 14);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(4, 1, 0);
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1f2937, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(-8, 16, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 80),
  new THREE.MeshStandardMaterial({ color: 0x17233d, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.x = 70;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(240, 120, 0x31517d, 0x22345a);
grid.position.x = 70;
grid.position.y = 0.01;
scene.add(grid);

const startLine = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.04, 34),
  new THREE.MeshBasicMaterial({ color: 0xa7f3d0 })
);
startLine.position.set(0, 0.03, 0);
scene.add(startLine);

const distanceMarkers = new THREE.Group();
scene.add(distanceMarkers);
for (let x = 5; x <= 100; x += 5) {
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.025, 34),
    new THREE.MeshBasicMaterial({ color: x % 10 === 0 ? 0x7dd3fc : 0x334155, transparent: true, opacity: 0.75 })
  );
  marker.position.set(x, 0.025, 0);
  distanceMarkers.add(marker);
}

let obstacles = [];
const obstacleGroup = new THREE.Group();
scene.add(obstacleGroup);

let running = false;
let complete = false;
let showingBest = false;
let generation = 0;
let generationTime = 0;
let bestDistance = 0;
let bestGenome = null;
let lastImprovementGeneration = 0;
let population = [];
let creatures = [];
let visualAccumulator = 0;
let fastTimer = null;
let obstacleCursor = 8;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

function choice(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function settings() {
  return {
    populationSize: clamp(Number(populationSizeInput.value) || 24, 4, 80),
    generationSeconds: clamp(Number(generationSecondsInput.value) || 14, 4, 40),
    mutationRate: clamp(Number(mutationRateInput.value) || 0.16, 0, 0.5),
    visualSpeed: clamp(Number(visualSpeedInput.value) || 1, 0.25, 4),
    targetDistance: clamp(Number(targetDistanceInput.value) || 30, 1, 500),
    maxGenerations: clamp(Number(maxGenerationsInput.value) || 120, 1, 10000),
    stagnationLimit: clamp(Number(stagnationLimitInput.value) || 35, 1, 500),
    visualsOn: visualMode.value === 'on'
  };
}

function edgeKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function randomGenome() {
  const nodeCount = randInt(MIN_NODES, MAX_NODES);
  const nodes = [];
  for (let i = 0; i < nodeCount; i++) {
    nodes.push({
      x: rand(-1.1, 1.1),
      y: rand(0.45, 1.55),
      z: rand(-0.9, 0.9),
      radius: rand(0.13, 0.28),
      mass: rand(0.7, 1.5)
    });
  }

  const edges = [];
  const used = new Set();
  const addEdge = (a, b) => {
    if (a === b) return;
    const key = edgeKey(a, b);
    if (used.has(key)) return;
    used.add(key);
    const dx = nodes[a].x - nodes[b].x;
    const dy = nodes[a].y - nodes[b].y;
    const dz = nodes[a].z - nodes[b].z;
    edges.push({
      a,
      b,
      rest: clamp(Math.sqrt(dx * dx + dy * dy + dz * dz), 0.35, 2.4),
      muscle: Math.random() < 0.68,
      phase: rand(0, Math.PI * 2),
      amp: rand(0.08, 0.42),
      freq: rand(0.55, 2.2),
      stiffness: rand(0.45, 0.95)
    });
  };

  for (let i = 1; i < nodeCount; i++) addEdge(i, randInt(0, i - 1));
  const extra = randInt(1, Math.max(2, nodeCount - 2));
  for (let i = 0; i < extra; i++) addEdge(randInt(0, nodeCount - 1), randInt(0, nodeCount - 1));

  return { nodes, edges, fitness: 0 };
}

function cloneGenome(genome) {
  return JSON.parse(JSON.stringify(genome));
}

function repairGenome(genome) {
  genome.nodes = genome.nodes.slice(0, MAX_NODES);
  while (genome.nodes.length < MIN_NODES) {
    genome.nodes.push({ x: rand(-1, 1), y: rand(0.5, 1.4), z: rand(-0.8, 0.8), radius: rand(0.14, 0.26), mass: rand(0.7, 1.4) });
  }
  const count = genome.nodes.length;
  const seen = new Set();
  genome.edges = genome.edges.filter(edge => {
    if (edge.a < 0 || edge.b < 0 || edge.a >= count || edge.b >= count || edge.a === edge.b) return false;
    const key = edgeKey(edge.a, edge.b);
    if (seen.has(key)) return false;
    seen.add(key);
    edge.rest = clamp(edge.rest, 0.3, 2.8);
    edge.amp = clamp(edge.amp, 0, 0.55);
    edge.freq = clamp(edge.freq, 0.2, 3.2);
    edge.stiffness = clamp(edge.stiffness, 0.15, 1);
    return true;
  });

  const parent = genome.nodes.map((_, i) => i);
  const find = x => parent[x] === x ? x : (parent[x] = find(parent[x]));
  const union = (a, b) => { parent[find(a)] = find(b); };
  genome.edges.forEach(edge => union(edge.a, edge.b));
  for (let i = 1; i < count; i++) {
    if (find(i) !== find(0)) {
      genome.edges.push({
        a: i,
        b: 0,
        rest: rand(0.7, 1.6),
        muscle: Math.random() < 0.6,
        phase: rand(0, Math.PI * 2),
        amp: rand(0.08, 0.35),
        freq: rand(0.6, 2),
        stiffness: rand(0.45, 0.9)
      });
      union(i, 0);
    }
  }
  return genome;
}

function crossover(a, b) {
  const child = { nodes: [], edges: [], fitness: 0 };
  const nodeCount = Math.random() < 0.5 ? a.nodes.length : b.nodes.length;
  for (let i = 0; i < nodeCount; i++) {
    const source = Math.random() < 0.5 ? (a.nodes[i] || choice(a.nodes)) : (b.nodes[i] || choice(b.nodes));
    child.nodes.push({ ...source });
  }
  const edgeMap = new Map();
  for (const edge of [...a.edges, ...b.edges]) {
    const key = edgeKey(edge.a, edge.b);
    if (!edgeMap.has(key) || Math.random() < 0.5) edgeMap.set(key, { ...edge });
  }
  child.edges = [...edgeMap.values()].filter(() => Math.random() < 0.82);
  return repairGenome(child);
}

function mutate(genome, rate) {
  const child = cloneGenome(genome);
  for (const node of child.nodes) {
    if (Math.random() < rate) node.x += rand(-0.22, 0.22);
    if (Math.random() < rate) node.y = clamp(node.y + rand(-0.18, 0.18), 0.25, 2.1);
    if (Math.random() < rate) node.z += rand(-0.22, 0.22);
    if (Math.random() < rate * 0.6) node.radius = clamp(node.radius + rand(-0.04, 0.04), 0.09, 0.36);
    if (Math.random() < rate * 0.5) node.mass = clamp(node.mass + rand(-0.18, 0.18), 0.35, 2.2);
  }
  for (const edge of child.edges) {
    if (Math.random() < rate) edge.phase += rand(-0.8, 0.8);
    if (Math.random() < rate) edge.amp = clamp(edge.amp + rand(-0.1, 0.1), 0, 0.55);
    if (Math.random() < rate) edge.freq = clamp(edge.freq + rand(-0.35, 0.35), 0.2, 3.2);
    if (Math.random() < rate * 0.7) edge.rest = clamp(edge.rest + rand(-0.16, 0.16), 0.3, 2.8);
    if (Math.random() < rate * 0.25) edge.muscle = !edge.muscle;
  }
  if (Math.random() < rate * 0.55 && child.nodes.length < MAX_NODES) {
    const index = child.nodes.length;
    child.nodes.push({ x: rand(-1.2, 1.2), y: rand(0.4, 1.6), z: rand(-0.9, 0.9), radius: rand(0.13, 0.27), mass: rand(0.7, 1.4) });
    child.edges.push({ a: index, b: randInt(0, index - 1), rest: rand(0.6, 1.6), muscle: true, phase: rand(0, Math.PI * 2), amp: rand(0.1, 0.4), freq: rand(0.6, 2.2), stiffness: rand(0.45, 0.9) });
  }
  if (Math.random() < rate * 0.35 && child.nodes.length > MIN_NODES) {
    const removed = randInt(0, child.nodes.length - 1);
    child.nodes.splice(removed, 1);
    child.edges = child.edges
      .filter(edge => edge.a !== removed && edge.b !== removed)
      .map(edge => ({ ...edge, a: edge.a > removed ? edge.a - 1 : edge.a, b: edge.b > removed ? edge.b - 1 : edge.b }));
  }
  if (Math.random() < rate * 0.6) {
    child.edges.push({ a: randInt(0, child.nodes.length - 1), b: randInt(0, child.nodes.length - 1), rest: rand(0.5, 1.8), muscle: Math.random() < 0.7, phase: rand(0, Math.PI * 2), amp: rand(0.08, 0.42), freq: rand(0.5, 2.4), stiffness: rand(0.4, 0.95) });
  }
  if (Math.random() < rate * 0.3 && child.edges.length > child.nodes.length - 1) {
    child.edges.splice(randInt(0, child.edges.length - 1), 1);
  }
  return repairGenome(child);
}

function tournament(pop) {
  let winner = choice(pop);
  for (let i = 0; i < 2; i++) {
    const candidate = choice(pop);
    if ((candidate.fitness || 0) > (winner.fitness || 0)) winner = candidate;
  }
  return winner;
}

function makeCreature(genome, lane, color) {
  const z = (lane - (settings().populationSize - 1) / 2) * 1.35;
  const particles = genome.nodes.map(node => {
    const pos = new THREE.Vector3(node.x, node.y, z + node.z);
    return { pos, prev: pos.clone(), radius: node.radius, mass: node.mass };
  });
  const group = new THREE.Group();
  const nodeMeshes = particles.map(particle => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(particle.radius, 18, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05 })
    );
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  const edgeMeshes = genome.edges.map(edge => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(edge.muscle ? 0.045 : 0.03, edge.muscle ? 0.045 : 0.03, 1, 8),
      new THREE.MeshStandardMaterial({ color: edge.muscle ? 0xfbbf24 : 0xe2e8f0, roughness: 0.55 })
    );
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  scene.add(group);
  return { genome, particles, group, nodeMeshes, edgeMeshes, startX: centerX(particles), fitness: 0, lane };
}

function centerX(particles) {
  return particles.reduce((sum, p) => sum + p.pos.x, 0) / particles.length;
}

function clearCreatures() {
  for (const creature of creatures) {
    scene.remove(creature.group);
    creature.group.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) object.material.dispose();
    });
  }
  creatures = [];
}

function startGeneration() {
  clearCreatures();
  generationTime = 0;
  creatures = population.map((genome, index) => makeCreature(genome, index, COLORS[index % COLORS.length]));
  syncMeshes();
  updateStats();
}

function resetEvolution() {
  const s = settings();
  running = false;
  complete = false;
  showingBest = false;
  generation = 0;
  bestDistance = 0;
  bestGenome = null;
  lastImprovementGeneration = 0;
  population = Array.from({ length: s.populationSize }, () => randomGenome());
  runButton.textContent = 'Run';
  showBestButton.disabled = true;
  bestSummary.textContent = 'No completed generation yet.';
  startGeneration();
  setStatus('Ready. Press Run to evolve weird creatures.');
}

function collideParticle(p) {
  if (p.pos.y < p.radius) {
    p.pos.y = p.radius;
    const vx = p.pos.x - p.prev.x;
    const vz = p.pos.z - p.prev.z;
    p.prev.x = p.pos.x - vx * 0.55;
    p.prev.z = p.pos.z - vz * 0.55;
  }
  for (const obstacle of obstacles) {
    if (obstacle.type === 'box') {
      const minX = obstacle.x - obstacle.width / 2;
      const maxX = obstacle.x + obstacle.width / 2;
      const minZ = obstacle.z - obstacle.depth / 2;
      const maxZ = obstacle.z + obstacle.depth / 2;
      if (p.pos.x > minX - p.radius && p.pos.x < maxX + p.radius && p.pos.z > minZ - p.radius && p.pos.z < maxZ + p.radius && p.pos.y < obstacle.height + p.radius) {
        const pushLeft = Math.abs(p.pos.x - (minX - p.radius));
        const pushRight = Math.abs((maxX + p.radius) - p.pos.x);
        const pushTop = Math.abs((obstacle.height + p.radius) - p.pos.y);
        const smallest = Math.min(pushLeft, pushRight, pushTop);
        if (smallest === pushTop) p.pos.y = obstacle.height + p.radius;
        else if (smallest === pushLeft) p.pos.x = minX - p.radius;
        else p.pos.x = maxX + p.radius;
      }
    } else if (obstacle.type === 'sphere') {
      const center = new THREE.Vector3(obstacle.x, obstacle.radius, obstacle.z);
      const delta = p.pos.clone().sub(center);
      const distance = delta.length();
      const minDistance = obstacle.radius + p.radius;
      if (distance > 0 && distance < minDistance) {
        p.pos.copy(center.add(delta.multiplyScalar(minDistance / distance)));
      }
    }
  }
}

function stepCreature(creature, time) {
  for (const p of creature.particles) {
    const velocity = p.pos.clone().sub(p.prev).multiplyScalar(0.985);
    p.prev.copy(p.pos);
    p.pos.add(velocity);
    p.pos.y += GRAVITY * DT * DT;
  }

  for (let iteration = 0; iteration < 5; iteration++) {
    for (const edge of creature.genome.edges) {
      const a = creature.particles[edge.a];
      const b = creature.particles[edge.b];
      const delta = b.pos.clone().sub(a.pos);
      const distance = Math.max(delta.length(), 0.0001);
      const target = edge.muscle ? edge.rest * (1 + edge.amp * Math.sin(Math.PI * 2 * edge.freq * time + edge.phase)) : edge.rest;
      const difference = (distance - target) / distance;
      const totalMass = a.mass + b.mass;
      a.pos.add(delta.clone().multiplyScalar(difference * edge.stiffness * (b.mass / totalMass)));
      b.pos.sub(delta.clone().multiplyScalar(difference * edge.stiffness * (a.mass / totalMass)));
    }
    for (const p of creature.particles) collideParticle(p);
  }
  creature.fitness = Math.max(0, centerX(creature.particles) - creature.startX);
}

function stepSimulation() {
  generationTime += DT;
  for (const creature of creatures) stepCreature(creature, generationTime);
  if (generationTime >= settings().generationSeconds) finishGeneration();
}

function finishGeneration() {
  generation += 1;
  creatures.forEach((creature, index) => { population[index].fitness = creature.fitness; });
  const sorted = [...population].sort((a, b) => (b.fitness || 0) - (a.fitness || 0));
  const generationBest = sorted[0]?.fitness || 0;
  if (generationBest > bestDistance + 0.001) {
    bestDistance = generationBest;
    bestGenome = cloneGenome(sorted[0]);
    lastImprovementGeneration = generation;
  }
  const average = population.reduce((sum, genome) => sum + (genome.fitness || 0), 0) / population.length;
  bestSummary.textContent = `Generation ${generation}: best ${generationBest.toFixed(1)} m, average ${average.toFixed(1)} m. Best genome has ${bestGenome.nodes.length} body nodes and ${bestGenome.edges.length} links.`;
  showBestButton.disabled = !bestGenome;

  const s = settings();
  const stagnant = generation - lastImprovementGeneration;
  if (bestDistance >= s.targetDistance || generation >= s.maxGenerations || stagnant >= s.stagnationLimit) {
    complete = true;
    running = false;
    runButton.textContent = 'Run again';
    const reason = bestDistance >= s.targetDistance ? 'target distance reached' : generation >= s.maxGenerations ? 'max generations reached' : 'best distance stopped improving';
    setStatus(`Complete: ${reason}. Best distance ${bestDistance.toFixed(1)} m.`);
    showBestCreature();
    updateStats();
    return;
  }

  const next = [];
  next.push(cloneGenome(sorted[0]));
  if (sorted[1]) next.push(cloneGenome(sorted[1]));
  while (next.length < s.populationSize) {
    const parentA = tournament(population);
    const parentB = tournament(population);
    next.push(mutate(crossover(parentA, parentB), s.mutationRate));
  }
  population = next;
  startGeneration();
  setStatus(`Generation ${generation + 1} running. Best so far ${bestDistance.toFixed(1)} m.`);
}

function showBestCreature() {
  if (!bestGenome) return;
  showingBest = true;
  clearCreatures();
  const showcase = makeCreature(cloneGenome(bestGenome), Math.floor(settings().populationSize / 2), 0xa7f3d0);
  showcase.startX = centerX(showcase.particles);
  creatures = [showcase];
  generationTime = 0;
  syncMeshes();
  setStatus(`Showing best creature. Best distance ${bestDistance.toFixed(1)} m.`);
}

function syncMeshes() {
  for (const creature of creatures) {
    creature.particles.forEach((particle, index) => creature.nodeMeshes[index].position.copy(particle.pos));
    creature.genome.edges.forEach((edge, index) => {
      const a = creature.particles[edge.a].pos;
      const b = creature.particles[edge.b].pos;
      const mesh = creature.edgeMeshes[index];
      const midpoint = a.clone().add(b).multiplyScalar(0.5);
      const direction = b.clone().sub(a);
      mesh.position.copy(midpoint);
      mesh.scale.set(1, Math.max(direction.length(), 0.001), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    });
  }
}

function leaderDistance() {
  return creatures.reduce((max, creature) => Math.max(max, creature.fitness || 0), 0);
}

function updateStats() {
  const average = population.length ? population.reduce((sum, genome) => sum + (genome.fitness || 0), 0) / population.length : 0;
  statGeneration.textContent = String(generation);
  statBest.textContent = `${bestDistance.toFixed(1)} m`;
  statAverage.textContent = `${average.toFixed(1)} m`;
  statLeader.textContent = `${leaderDistance().toFixed(1)} m`;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function rebuildObstacles() {
  obstacleGroup.clear();
  for (const obstacle of obstacles) {
    if (obstacle.type === 'box') {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(obstacle.width, obstacle.height, obstacle.depth),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 })
      );
      mesh.position.set(obstacle.x, obstacle.height / 2, obstacle.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      obstacleGroup.add(mesh);
    } else {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(obstacle.radius, 28, 18),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
      );
      mesh.position.set(obstacle.x, obstacle.radius, obstacle.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      obstacleGroup.add(mesh);
    }
  }
}

function addObstacle(type) {
  if (type === 'box') {
    obstacles.push({ type, x: obstacleCursor, z: 0, width: 0.7, depth: 34, height: rand(0.55, 1.05) });
  } else {
    obstacles.push({ type, x: obstacleCursor, z: rand(-3, 3), radius: rand(0.65, 1.05) });
  }
  obstacleCursor += rand(5, 9);
  rebuildObstacles();
  setStatus('Obstacle added. It applies to the current track immediately.');
}

function resize() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}

function animate() {
  requestAnimationFrame(animate);
  const s = settings();
  if (running && !complete) {
    if (s.visualsOn) {
      visualAccumulator += DT * s.visualSpeed;
      while (visualAccumulator >= DT && running && !complete) {
        stepSimulation();
        visualAccumulator -= DT;
      }
      syncMeshes();
      updateStats();
    }
  } else if (showingBest && s.visualsOn) {
    generationTime += DT;
    for (const creature of creatures) stepCreature(creature, generationTime);
    if (generationTime > s.generationSeconds) showBestCreature();
    syncMeshes();
    updateStats();
  }

  const leader = creatures.reduce((best, creature) => Math.max(best, centerX(creature.particles)), 0);
  if (s.visualsOn) {
    controls.target.lerp(new THREE.Vector3(Math.max(4, leader), 1, 0), 0.035);
    camera.position.lerp(new THREE.Vector3(Math.max(-8, leader - 9), 7, 14), 0.025);
  }
  controls.update();
  renderer.render(scene, camera);
}

function runFastChunk() {
  if (!running || complete || settings().visualsOn) return;
  const started = performance.now();
  while (running && !complete && performance.now() - started < 24) {
    stepSimulation();
  }
  updateStats();
  fastTimer = setTimeout(runFastChunk, 0);
}

function updateVisualMode() {
  const on = settings().visualsOn;
  fastOverlay.hidden = on;
  renderer.domElement.style.visibility = on ? 'visible' : 'hidden';
  if (on) {
    if (fastTimer) clearTimeout(fastTimer);
    if (complete) showBestCreature();
    else syncMeshes();
    setStatus(complete ? `Complete. Best distance ${bestDistance.toFixed(1)} m.` : 'Visuals on. Showing the current simulation state.');
  } else {
    setStatus('Visuals off. Running generations as fast as possible.');
    runFastChunk();
  }
}

runButton.addEventListener('click', () => {
  if (complete) resetEvolution();
  running = !running;
  showingBest = false;
  runButton.textContent = running ? 'Pause' : 'Run';
  setStatus(running ? 'Evolution running.' : 'Paused.');
  if (running && !settings().visualsOn) runFastChunk();
});

resetButton.addEventListener('click', resetEvolution);
visualMode.addEventListener('change', updateVisualMode);
addBoxButton.addEventListener('click', () => addObstacle('box'));
addSphereButton.addEventListener('click', () => addObstacle('sphere'));
clearObstaclesButton.addEventListener('click', () => {
  obstacles = [];
  obstacleCursor = 8;
  rebuildObstacles();
  setStatus('Obstacles cleared.');
});
showBestButton.addEventListener('click', showBestCreature);
mutationRateInput.addEventListener('input', () => { mutationValue.textContent = `${Math.round(Number(mutationRateInput.value) * 100)}%`; });
visualSpeedInput.addEventListener('input', () => { speedValue.textContent = `${visualSpeedInput.value}x`; });
populationSizeInput.addEventListener('change', resetEvolution);

window.addEventListener('resize', resize);
resize();
resetEvolution();
animate();
