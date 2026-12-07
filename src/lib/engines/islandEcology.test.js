import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { carveWaterfallChannel } from './waterfallVisuals.js';
import {
  advanceHabitatPopulation,
  carveFreshwaterBasins,
  createEndemicPlantPopulation,
  createFlowerPatches,
  createFreshwaterPonds,
  createHabitatPopulation,
  FRESHWATER_PONDS,
  ISLAND_ENDEMICS,
  isInsideFreshwaterPond
} from './islandEcology.js';

const SEED = 41041;

test('freshwater pools are carved into the terrain and their waterline sits inside each basin', (t) => {
  const geometry = createTerrainGeometry(SEED);
  t.after(() => geometry.dispose());
  const originalHeights = FRESHWATER_PONDS.map((pond) => terrainSurfaceHeightAt(geometry, pond.x, pond.z));
  const ponds = carveFreshwaterBasins(geometry, { seed: SEED });
  assert.equal(ponds.length, FRESHWATER_PONDS.length);

  ponds.forEach((pond, index) => {
    const floor = terrainSurfaceHeightAt(geometry, pond.x, pond.z);
    assert.ok(floor < originalHeights[index] - 1.5, `${pond.name} has a real depression in the rendered heightfield`);
    assert.ok(pond.waterLevel < originalHeights[index], `${pond.name} waterline is below the untouched terrain surface`);
    assert.ok(pond.waterLevel > floor, `${pond.name} waterline is above the basin floor`);
    assert.equal(isInsideFreshwaterPond(pond.x, pond.z), true);
  });
});

test('fictional endemic plants and animals stay within their tiny island habitats', (t) => {
  const geometry = createTerrainGeometry(SEED);
  t.after(() => geometry.dispose());
  const ponds = carveFreshwaterBasins(geometry, { seed: SEED });
  carveWaterfallChannel(geometry, (x, z) => terrainSurfaceHeightAt(geometry, x, z));
  const heightAt = (x, z) => terrainSurfaceHeightAt(geometry, x, z);
  const plants = createEndemicPlantPopulation({ seed: SEED, heightAt, ponds });
  assert.deepEqual(plants, createEndemicPlantPopulation({ seed: SEED, heightAt, ponds }), 'endemic plant locations stay deterministic for the island seed');
  for (const species of ISLAND_ENDEMICS.filter((entry) => entry.category === 'Plant')) {
    const found = plants.filter((plant) => plant.speciesId === species.id);
    assert.equal(found.length, species.count, `${species.name} has a small, fixed local population`);
    assert.ok(found.every((plant) => Math.hypot(plant.x - species.centerX, plant.z - species.centerZ) <= species.radius));
    assert.ok(found.every((plant) => species.biomes.includes(plant.biome)), `${species.name} remains in its specialist biome`);
    assert.ok(found.every((plant) => plant.y > 0.5 && !isInsideFreshwaterPond(plant.x, plant.z, 0.8)));
  }

  const population = createHabitatPopulation({ seed: SEED, heightAt, ponds, trees: [] });
  const snails = population.animals.filter((animal) => animal.species === 'tree-snail');
  const skinks = population.animals.filter((animal) => animal.species === 'islet-skink');
  assert.equal(snails.length, 3);
  assert.equal(skinks.length, 2);
  assert.ok(snails.every((animal) => Math.hypot(animal.x + 101, animal.z + 134) < 22));
  assert.ok(skinks.every((animal) => Math.hypot(animal.x + 323, animal.z - 38) < 17));
  for (let frame = 0; frame < 120; frame += 1) {
    advanceHabitatPopulation(population, 0.1, { time: frame * 0.1, heightAt, seed: SEED, player: { x: -323, z: 38 } });
  }
  assert.ok(population.animals.filter((animal) => animal.endemic).every((animal) => Number.isFinite(animal.x + animal.y + animal.z)));
  assert.ok(population.animals.filter((animal) => animal.species === 'tree-snail').every((animal) => Math.hypot(animal.x + 101, animal.z + 134) <= 22));
  assert.ok(population.animals.filter((animal) => animal.species === 'islet-skink').every((animal) => Math.hypot(animal.x + 323, animal.z - 38) <= 17));
});

test('flower patches and fauna populate habitats deterministically without planting in freshwater', () => {
  const heightAt = () => 12;
  const ponds = createFreshwaterPonds(SEED);
  const flowerPatches = createFlowerPatches({ seed: SEED, heightAt, ponds });
  assert.equal(flowerPatches.length, 4);
  assert.ok(flowerPatches.every((patch) => patch.flowers.length > 8));
  assert.ok(flowerPatches.flatMap((patch) => patch.flowers).every((flower) => !isInsideFreshwaterPond(flower.x, flower.z, 1)));

  const trees = Array.from({ length: 12 }, (_, index) => ({ x: 220 + index * 4, y: 12, z: 145, scale: 0.9 }));
  const population = createHabitatPopulation({ seed: SEED, heightAt, trees, ponds, flowerPatches });
  const counts = Object.fromEntries([...new Set(population.animals.map((animal) => animal.species))]
    .map((species) => [species, population.animals.filter((animal) => animal.species === species).length]));
  assert.equal(counts.songbird, 9);
  assert.equal(counts.butterfly, 12);
  assert.equal(counts.duck, 4);
  assert.equal(counts.fish, 12);
  assert.equal(counts.chicken, 6);
  assert.equal(counts['tree-snail'], 3);
  assert.equal(counts['islet-skink'], 2);
  assert.equal(population.plants.length, 10, 'spring and strand endemics occupy their matched lowland habitats');

  const initialCounts = { ...counts };
  advanceHabitatPopulation(population, 0.1, { time: 0.1, heightAt, seed: SEED, peaceful: true });
  const afterCounts = Object.fromEntries([...new Set(population.animals.map((animal) => animal.species))]
    .map((species) => [species, population.animals.filter((animal) => animal.species === species).length]));
  assert.deepEqual(afterCounts, initialCounts, 'lightweight movement changes behavior, not habitat population sizes');
  assert.ok(population.animals.every((animal) => Number.isFinite(animal.x + animal.y + animal.z)));
});
