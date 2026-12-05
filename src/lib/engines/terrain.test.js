import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTerrain, createTerrainGeometry } from './terrain.js';

test('terrain detail maps are tiled, color-managed and paired with a normal map', (t) => {
  const terrain = createTerrain(41041);
  t.after(() => {
    terrain.geometry.dispose();
    terrain.material.map.dispose();
    terrain.material.normalMap.dispose();
    terrain.material.dispose();
  });

  const { map, normalMap } = terrain.material;
  assert.equal(map.image.width, 256);
  assert.equal(map.image.height, 256);
  assert.equal(map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(map.wrapS, THREE.RepeatWrapping);
  assert.equal(map.wrapT, THREE.RepeatWrapping);
  assert.equal(map.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(normalMap.colorSpace, THREE.NoColorSpace);
  assert.equal(normalMap.wrapS, THREE.RepeatWrapping);
  assert.deepEqual(terrain.material.normalScale.toArray(), [0.12, 0.12]);
  assert.ok(terrain.geometry.attributes.color.count === terrain.geometry.attributes.position.count);
  assert.ok(new Set(map.image.data.filter((_, index) => index % 4 === 0)).size > 8, 'procedural albedo includes surface variation');
  assert.ok(new Set(normalMap.image.data.filter((_, index) => index % 4 === 0)).size > 8, 'procedural normal map includes micro relief');
  let largestSeamStep = 0;
  const pixels = map.image.data;
  for (let edge = 0; edge < 256; edge += 1) {
    const firstColumn = (edge * 256) * 4;
    const lastColumn = (edge * 256 + 255) * 4;
    const firstRow = edge * 4;
    const lastRow = (255 * 256 + edge) * 4;
    largestSeamStep = Math.max(largestSeamStep, Math.abs(pixels[firstColumn] - pixels[lastColumn]), Math.abs(pixels[firstRow] - pixels[lastRow]));
  }
  assert.ok(largestSeamStep <= 1, `albedo tiling seam stays below one color value (got ${largestSeamStep})`);
});

test('procedural terrain geometry is deterministic for a fixed seed', (t) => {
  const first = createTerrainGeometry(41041, 32, 820);
  const second = createTerrainGeometry(41041, 32, 820);
  t.after(() => { first.dispose(); second.dispose(); });
  assert.deepEqual(Array.from(first.attributes.position.array), Array.from(second.attributes.position.array));
  assert.deepEqual(Array.from(first.attributes.color.array), Array.from(second.attributes.color.array));
  assert.ok(first.attributes.normal.count > 1000);
});
