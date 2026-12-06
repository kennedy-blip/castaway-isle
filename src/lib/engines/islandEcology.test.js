import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import {
  advanceHabitatPopulation,
  carveFreshwaterBasins,
  createFlowerPatches,
  createFreshwaterPonds,
  createHabitatPopulation,
  FRESHWATER_PONDS,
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

  const initialCounts = { ...counts };
  advanceHabitatPopulation(population, 0.1, { time: 0.1, heightAt, seed: SEED, peaceful: true });
  const afterCounts = Object.fromEntries([...new Set(population.animals.map((animal) => animal.species))]
    .map((species) => [species, population.animals.filter((animal) => animal.species === species).length]));
  assert.deepEqual(afterCounts, initialCounts, 'lightweight movement changes behavior, not habitat population sizes');
  assert.ok(population.animals.every((animal) => Number.isFinite(animal.x + animal.y + animal.z)));
});
