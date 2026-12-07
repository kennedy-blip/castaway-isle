import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { carveFreshwaterBasins, isInsideFreshwaterPond } from './islandEcology.js';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { createWildlifeVisuals } from './wildlifeVisuals.js';

test('habitat wildlife visuals build and update instanced animal batches', (t) => {
  const seed = 41041;
  const terrain = createTerrainGeometry(seed);
  t.after(() => terrain.dispose());
  const ponds = carveFreshwaterBasins(terrain, { seed });
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  const trees = [];
  for (let x = -205; x <= 205 && trees.length < 12; x += 12) {
    for (let z = -205; z <= 205 && trees.length < 12; z += 12) {
      const y = heightAt(x, z);
      if (y > 5 && y < 39 && !isInsideFreshwaterPond(x, z, 1)) trees.push({ x, y, z, scale: 0.9 });
    }
  }

  const scene = new THREE.Scene();
  const wildlife = createWildlifeVisuals(scene, { seed, heightAt, trees, ponds });
  const names = new Set(scene.children.map((object) => object.name));
  assert.ok(names.has('habitat birds, ducks, and village poultry'));
  assert.ok(names.has('clear-water pond fish'));
  assert.ok(names.has('sun-basking island geckos'));
  assert.ok(names.has('tidal shore crabs'));
  assert.ok(names.has('wild boar · Ashwake hunting grounds'));
  assert.ok(names.has('rare endemic plants · habitat-restricted rosettes'));
  assert.ok(names.has('Veilwater endemic canopy snails'));
  assert.ok(wildlife.population.animals.length > 45);
  assert.ok(wildlife.population.plants.length >= 13);
  assert.equal(wildlife.population.animals.filter((animal) => animal.endemic).length, 5);

  wildlife.update(1 / 60, 0.1, { x: 0, z: 0 }, true);
  assert.ok(wildlife.population.animals.every((animal) => Number.isFinite(animal.x + animal.y + animal.z)));

  t.after(() => {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      }
    });
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
  });
});
