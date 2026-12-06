import * as THREE from 'three';
import { advanceHabitatPopulation, createFlowerPatches, createFreshwaterPonds, createHabitatPopulation, FRESHWATER_PONDS } from './islandEcology.js';
import { islandHeightAt } from './noise.js';

const TAU = Math.PI * 2;
const SPHERE = new THREE.SphereGeometry(1, 9, 7);

function makeInstanced(scene, name, geometry, material, count) {
  if (!count) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function placePart(mesh, index, parentMatrix, dummy, localMatrix, position, scale, rotation = [0, 0, 0]) {
  if (!mesh) return;
  dummy.position.set(position[0], position[1], position[2]);
  dummy.rotation.set(rotation[0], rotation[1], rotation[2]);
  dummy.scale.set(scale[0], scale[1], scale[2]);
  dummy.updateMatrix();
  localMatrix.multiplyMatrices(parentMatrix, dummy.matrix);
  mesh.setMatrixAt(index, localMatrix);
}

function markUpdated(...meshes) {
  for (const mesh of meshes) if (mesh?.instanceMatrix) mesh.instanceMatrix.needsUpdate = true;
}

function colorInstances(mesh, colors) {
  if (!mesh) return;
  colors.forEach((color, index) => mesh.setColorAt(index, new THREE.Color(color || '#ffffff')));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function createPondVisuals(scene, ponds, heightAt) {
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: '#4cafa9',
    roughness: 0.2,
    metalness: 0.03,
    clearcoat: 0.44,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const bankMaterial = new THREE.MeshStandardMaterial({ color: '#9a9372', roughness: 0.98 });
  const reedMaterial = new THREE.MeshStandardMaterial({ color: '#637e4e', roughness: 0.95, side: THREE.DoubleSide });
  const rings = [];
  for (const pond of ponds) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(pond.waterRadius, 40), waterMaterial);
    water.name = `freshwater pool · ${pond.name}`;
    water.rotation.x = -Math.PI / 2;
    water.position.set(pond.x, pond.waterLevel, pond.z);
    water.renderOrder = 2;
    scene.add(water);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(pond.waterRadius * 0.98, 0.16, 6, 48), bankMaterial);
    ring.name = `stone-and-sand pool edge · ${pond.name}`;
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pond.x, pond.waterLevel - 0.08, pond.z);
    ring.scale.set(1.04, 0.92, 1);
    ring.receiveShadow = true;
    scene.add(ring);
    rings.push(ring);

    for (let index = 0; index < 8; index += 1) {
      const angle = index / 8 * TAU + (pond.id === 'veilwater-spring' ? 0.22 : 0.58);
      const radius = pond.waterRadius * (1.08 + index % 2 * 0.1);
      const x = pond.x + Math.cos(angle) * radius;
      const z = pond.z + Math.sin(angle) * radius;
      const ground = heightAt(x, z);
      if (!Number.isFinite(ground) || ground < pond.waterLevel + 0.15) continue;
      const reed = new THREE.Group();
      reed.name = `spring reed · ${pond.name}`;
      reed.position.set(x, ground, z);
      reed.rotation.y = angle;
      for (let stem = 0; stem < 3; stem += 1) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.78 + stem * 0.12, 5), reedMaterial);
        blade.position.set((stem - 1) * 0.1, 0.39 + stem * 0.07, 0);
        blade.rotation.z = (stem - 1) * 0.14;
        reed.add(blade);
      }
      scene.add(reed);
    }
  }
  return { rings, waterMaterial };
}

function createFlowers(scene, patches) {
  const flowers = patches.flatMap((patch) => patch.flowers || []);
  if (!flowers.length) return null;
  const stemMaterial = new THREE.MeshStandardMaterial({ color: '#678454', roughness: 0.96 });
  const bloomMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.76 });
  const stems = makeInstanced(scene, 'flower stems · nectar patches', new THREE.CylinderGeometry(0.018, 0.028, 0.46, 5), stemMaterial, flowers.length);
  const blooms = makeInstanced(scene, 'colored island wildflowers', new THREE.IcosahedronGeometry(0.105, 0), bloomMaterial, flowers.length);
  const dummy = new THREE.Object3D();
  flowers.forEach((flower, index) => {
    const height = 0.6 * flower.scale;
    dummy.position.set(flower.x, flower.y + height * 0.38, flower.z);
    dummy.rotation.set(0.04, flower.phase, 0.05);
    dummy.scale.set(flower.scale, flower.scale, flower.scale);
    dummy.updateMatrix();
    stems.setMatrixAt(index, dummy.matrix);
    dummy.position.y = flower.y + height * 0.86;
    dummy.scale.setScalar(0.75 * flower.scale);
    dummy.updateMatrix();
    blooms.setMatrixAt(index, dummy.matrix);
  });
  colorInstances(blooms, flowers.map((flower) => flower.color));
  markUpdated(stems, blooms);
  return { flowers, stems, blooms };
}

function createAvianBatches(scene, animals) {
  const birds = animals.filter((animal) => ['songbird', 'duck', 'chicken'].includes(animal.species));
  if (!birds.length) return null;
  const feathers = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true });
  const beaks = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, flatShading: true });
  const bodies = makeInstanced(scene, 'habitat birds, ducks, and village poultry', SPHERE, feathers, birds.length);
  const heads = makeInstanced(scene, 'avian heads', SPHERE, feathers, birds.length);
  const wings = makeInstanced(scene, 'flapping and folded avian wings', SPHERE, feathers, birds.length * 2);
  const bills = makeInstanced(scene, 'avian beaks', new THREE.ConeGeometry(0.5, 1, 5), beaks, birds.length);
  const combs = makeInstanced(scene, 'village rooster combs', SPHERE, beaks, birds.length);
  colorInstances(bodies, birds.map((animal) => animal.bodyColor));
  colorInstances(heads, birds.map((animal) => animal.headColor || animal.bodyColor));
  colorInstances(wings, birds.flatMap((animal) => [animal.wingColor || animal.bodyColor, animal.wingColor || animal.bodyColor]));
  colorInstances(bills, birds.map((animal) => animal.beakColor || '#d99b4b'));
  colorInstances(combs, birds.map(() => '#b94d4e'));
  return { birds, bodies, heads, wings, bills, combs };
}

function createButterflyBatches(scene, animals) {
  const butterflies = animals.filter((animal) => animal.species === 'butterfly');
  if (!butterflies.length) return null;
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.76, side: THREE.DoubleSide, flatShading: true });
  const bodies = makeInstanced(scene, 'nectar-seeking butterflies', new THREE.SphereGeometry(1, 7, 5), material, butterflies.length);
  const wings = makeInstanced(scene, 'fluttering butterfly wings', new THREE.CircleGeometry(1, 7), material, butterflies.length * 2);
  colorInstances(bodies, butterflies.map((animal) => animal.bodyColor));
  colorInstances(wings, butterflies.flatMap((animal) => [animal.wingColor, animal.wingColor]));
  return { butterflies, bodies, wings };
}

function createGeckoBatches(scene, animals) {
  const geckos = animals.filter((animal) => animal.species === 'gecko');
  if (!geckos.length) return null;
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const bodies = makeInstanced(scene, 'sun-basking island geckos', SPHERE, material, geckos.length);
  const heads = makeInstanced(scene, 'gecko heads', SPHERE, material, geckos.length);
  const tails = makeInstanced(scene, 'gecko tails', new THREE.ConeGeometry(0.62, 1, 6), material, geckos.length);
  colorInstances(bodies, geckos.map((animal) => animal.bodyColor));
  colorInstances(heads, geckos.map((animal) => animal.bodyColor));
  colorInstances(tails, geckos.map((animal) => animal.bodyColor));
  return { geckos, bodies, heads, tails };
}

function createFishBatches(scene, animals) {
  const fish = animals.filter((animal) => animal.species === 'fish');
  if (!fish.length) return null;
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.48, metalness: 0.08, flatShading: true });
  const bodies = makeInstanced(scene, 'clear-water pond fish', SPHERE, material, fish.length);
  const tails = makeInstanced(scene, 'pond fish tails', new THREE.SphereGeometry(1, 7, 5), material, fish.length);
  colorInstances(bodies, fish.map((animal) => animal.bodyColor));
  colorInstances(tails, fish.map((animal) => animal.bodyColor));
  return { fish, bodies, tails };
}

function createBoarBatches(scene, animals) {
  const boars = animals.filter((animal) => animal.species === 'boar');
  if (!boars.length) return null;
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, flatShading: true });
  const bodies = makeInstanced(scene, 'wild boar · Ashwake hunting grounds', SPHERE, material, boars.length);
  const heads = makeInstanced(scene, 'wild boar heads', SPHERE, material, boars.length);
  const snouts = makeInstanced(scene, 'wild boar snouts', SPHERE, material, boars.length);
  colorInstances(bodies, boars.map((animal) => animal.bodyColor));
  colorInstances(heads, boars.map((animal) => animal.headColor || animal.bodyColor));
  colorInstances(snouts, boars.map(() => '#8e6f56'));
  return { boars, bodies, heads, snouts };
}

function createCrabBatches(scene, animals) {
  const crabs = animals.filter((animal) => animal.species === 'crab');
  if (!crabs.length) return null;
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, flatShading: true });
  const legMaterial = new THREE.MeshStandardMaterial({ color: '#b77453', roughness: 0.86, flatShading: true });
  const bodies = makeInstanced(scene, 'tidal shore crabs', new THREE.DodecahedronGeometry(1, 0), bodyMaterial, crabs.length);
  const legs = makeInstanced(scene, 'scuttling crab legs', new THREE.CylinderGeometry(0.045, 0.035, 0.34, 5), legMaterial, crabs.length * 4);
  colorInstances(bodies, crabs.map((animal) => animal.bodyColor));
  return { crabs, bodies, legs };
}

function distanceToPlayer(animal, player) {
  return player ? Math.hypot(animal.x - player.x, animal.z - player.z) : 0;
}

function createMatrixWriter() {
  return { parent: new THREE.Object3D(), part: new THREE.Object3D(), matrix: new THREE.Matrix4() };
}

function updateAvianBatches(batches, time, player, writer) {
  if (!batches) return;
  const { birds, bodies, heads, wings, bills, combs } = batches;
  const w = writer;
  birds.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const size = visible ? animal.size : 0.0001;
    const bob = animal.species === 'chicken' ? Math.max(0, Math.sin(time * 3.2 + animal.phase)) * 0.04 : 0;
    w.parent.position.set(animal.x, animal.y + bob, animal.z);
    w.parent.rotation.set(0, animal.yaw, 0);
    w.parent.scale.setScalar(size);
    w.parent.updateMatrix();
    const parent = w.parent.matrix;
    placePart(bodies, index, parent, w.part, w.matrix, [0, 0, 0], animal.species === 'songbird' ? [0.23, 0.16, 0.37] : [0.36, 0.24, 0.48]);
    placePart(heads, index, parent, w.part, w.matrix, [0, 0.1, 0.31], [0.145, 0.145, 0.15]);
    const flap = animal.mode === 'flying' ? Math.sin(time * 15 + animal.phase) * 0.72 : Math.sin(time * 2.1 + animal.phase) * 0.035;
    for (const side of [-1, 1]) {
      const wingIndex = index * 2 + (side > 0 ? 1 : 0);
      const lift = animal.mode === 'flying' ? Math.abs(flap) * 0.04 : 0;
      placePart(wings, wingIndex, parent, w.part, w.matrix, [side * 0.2, lift, -0.01], [0.24, 0.07, 0.22], [0, 0, side * (0.18 + flap)]);
    }
    const fowl = animal.species !== 'songbird';
    placePart(bills, index, parent, w.part, w.matrix, [0, 0.055, 0.47], fowl ? [0.075, 0.075, 0.12] : [0.0001, 0.0001, 0.0001], [Math.PI / 2, 0, 0]);
    placePart(combs, index, parent, w.part, w.matrix, [0, 0.245, 0.28], animal.species === 'chicken' ? [0.065, 0.075, 0.045] : [0.0001, 0.0001, 0.0001]);
  });
  markUpdated(bodies, heads, wings, bills, combs);
}

function updateButterflies(batches, time, player, writer) {
  if (!batches) return;
  const { butterflies, bodies, wings } = batches;
  const w = writer;
  butterflies.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const scale = visible ? animal.size : 0.0001;
    w.parent.position.set(animal.x, animal.y, animal.z);
    w.parent.rotation.set(0, animal.yaw, 0);
    w.parent.scale.setScalar(scale);
    w.parent.updateMatrix();
    const flap = Math.sin(time * 13 + animal.phase) * 0.75;
    placePart(bodies, index, w.parent.matrix, w.part, w.matrix, [0, 0, 0], [0.07, 0.24, 0.07]);
    for (const side of [-1, 1]) {
      const wingIndex = index * 2 + (side > 0 ? 1 : 0);
      placePart(wings, wingIndex, w.parent.matrix, w.part, w.matrix, [side * 0.115, 0.01, 0], [0.4, 0.52, 1], [side * (0.2 + flap), 0, side * 0.16]);
    }
  });
  markUpdated(bodies, wings);
}

function updateGeckos(batches, time, player, writer) {
  if (!batches) return;
  const { geckos, bodies, heads, tails } = batches;
  const w = writer;
  geckos.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const scale = visible ? animal.size : 0.0001;
    w.parent.position.set(animal.x, animal.y, animal.z);
    w.parent.rotation.set(0, animal.yaw, Math.sin(time * 3.1 + animal.phase) * 0.025);
    w.parent.scale.setScalar(scale);
    w.parent.updateMatrix();
    placePart(bodies, index, w.parent.matrix, w.part, w.matrix, [0, -0.025, 0], [0.39, 0.14, 0.58]);
    placePart(heads, index, w.parent.matrix, w.part, w.matrix, [0, 0.015, 0.49], [0.2, 0.13, 0.22]);
    placePart(tails, index, w.parent.matrix, w.part, w.matrix, [0, 0.01, -0.54], [0.23, 0.16, 0.6], [-Math.PI / 2, 0, 0]);
  });
  markUpdated(bodies, heads, tails);
}

function updateFish(batches, time, player, writer) {
  if (!batches) return;
  const { fish, bodies, tails } = batches;
  const w = writer;
  fish.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const scale = visible ? animal.size : 0.0001;
    w.parent.position.set(animal.x, animal.y, animal.z);
    w.parent.rotation.set(0, animal.yaw, Math.sin(time * 2 + animal.phase) * 0.06);
    w.parent.scale.setScalar(scale);
    w.parent.updateMatrix();
    placePart(bodies, index, w.parent.matrix, w.part, w.matrix, [0, 0, 0], [0.43, 0.18, 0.75]);
    placePart(tails, index, w.parent.matrix, w.part, w.matrix, [0, 0, -0.68], [0.1, 0.2, 0.3], [0, 0, Math.sin(time * 7 + animal.phase) * 0.32]);
  });
  markUpdated(bodies, tails);
}

function updateBoars(batches, time, player, writer) {
  if (!batches) return;
  const { boars, bodies, heads, snouts } = batches;
  const w = writer;
  boars.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const scale = visible ? animal.size : 0.0001;
    const alertLift = animal.alert && animal.mode !== 'fleeing' ? 0.035 : 0;
    w.parent.position.set(animal.x, animal.y + alertLift + Math.sin(time * 2.2 + animal.phase) * 0.015, animal.z);
    w.parent.rotation.set(0, animal.yaw, 0);
    w.parent.scale.setScalar(scale);
    w.parent.updateMatrix();
    placePart(bodies, index, w.parent.matrix, w.part, w.matrix, [0, 0, 0], [0.67, 0.4, 0.86]);
    placePart(heads, index, w.parent.matrix, w.part, w.matrix, [0, 0.09, 0.65], [0.34, 0.29, 0.33]);
    placePart(snouts, index, w.parent.matrix, w.part, w.matrix, [0, 0.015, 0.91], [0.22, 0.17, 0.22]);
  });
  markUpdated(bodies, heads, snouts);
}

function updateCrabs(batches, time, player, writer) {
  if (!batches) return;
  const { crabs, bodies, legs } = batches;
  const w = writer;
  crabs.forEach((animal, index) => {
    const visible = distanceToPlayer(animal, player) < animal.activeRadius;
    const scale = visible ? animal.size : 0.0001;
    w.parent.position.set(animal.x, animal.y + Math.sin(time * 4 + animal.phase) * 0.012, animal.z);
    w.parent.rotation.set(0, animal.yaw, 0);
    w.parent.scale.setScalar(scale);
    w.parent.updateMatrix();
    placePart(bodies, index, w.parent.matrix, w.part, w.matrix, [0, 0, 0], [0.45, 0.22, 0.5]);
    for (let leg = 0; leg < 4; leg += 1) {
      const side = leg % 2 === 0 ? -1 : 1;
      const front = leg < 2 ? 1 : -1;
      placePart(legs, index * 4 + leg, w.parent.matrix, w.part, w.matrix, [side * 0.32, -0.015, front * 0.22], [0.12, 0.36, 0.12], [0, 0, side * (0.56 + Math.sin(time * 5 + animal.phase + leg) * 0.12)]);
    }
  });
  markUpdated(bodies, legs);
}

export function createWildlifeVisuals(scene, { seed = 41041, heightAt, trees = [], ponds: pondSites = null } = {}) {
  const groundHeight = heightAt || ((x, z) => islandHeightAt(x, z, seed));
  const ponds = pondSites || createFreshwaterPonds(seed, FRESHWATER_PONDS);
  const pondVisuals = createPondVisuals(scene, ponds, groundHeight);
  const flowers = createFlowerPatches({ seed, heightAt: groundHeight, ponds });
  const flowerVisuals = createFlowers(scene, flowers);
  const population = createHabitatPopulation({ seed, heightAt: groundHeight, trees, ponds, flowerPatches: flowers });
  const batches = {
    avian: createAvianBatches(scene, population.animals),
    butterflies: createButterflyBatches(scene, population.animals),
    geckos: createGeckoBatches(scene, population.animals),
    fish: createFishBatches(scene, population.animals),
    boars: createBoarBatches(scene, population.animals),
    crabs: createCrabBatches(scene, population.animals)
  };
  const writers = {
    avian: createMatrixWriter(), butterflies: createMatrixWriter(), geckos: createMatrixWriter(),
    fish: createMatrixWriter(), boars: createMatrixWriter(), crabs: createMatrixWriter()
  };

  function update(dt, time, player, peaceful = false) {
    advanceHabitatPopulation(population, dt, {
      time,
      player,
      heightAt: groundHeight,
      seed,
      peaceful
    });
    updateAvianBatches(batches.avian, time, player, writers.avian);
    updateButterflies(batches.butterflies, time, player, writers.butterflies);
    updateGeckos(batches.geckos, time, player, writers.geckos);
    updateFish(batches.fish, time, player, writers.fish);
    updateBoars(batches.boars, time, player, writers.boars);
    updateCrabs(batches.crabs, time, player, writers.crabs);
    if (peaceful) {
      for (const animal of population.animals) if (animal.species === 'boar') animal.alert = false;
    }
    return population;
  }

  update(0, 0, null, false);
  return { population, flowers: flowerVisuals, ponds: pondVisuals, update };
}
