import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ART_DIRECTION_PALETTE } from './artDirectionPalette.js';
import { createTerrain, createTerrainGeometry, terrainColorFor, terrainSurfaceHeightAt, TERRAIN_PALETTE } from './terrain.js';
import { islandHeightAt } from './noise.js';

test('terrain detail maps are tiled, color-managed and paired with normal and roughness maps', (t) => {
  const terrain = createTerrain(41041);
  t.after(() => {
    terrain.geometry.dispose();
    terrain.material.map.dispose();
    terrain.material.normalMap.dispose();
    terrain.material.roughnessMap.dispose();
    terrain.material.dispose();
  });

  const { map, normalMap, roughnessMap } = terrain.material;
  assert.equal(map.image.width, 256);
  assert.equal(map.image.height, 256);
  assert.equal(map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(map.wrapS, THREE.RepeatWrapping);
  assert.equal(map.wrapT, THREE.RepeatWrapping);
  assert.equal(map.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(normalMap.colorSpace, THREE.NoColorSpace);
  assert.equal(normalMap.wrapS, THREE.RepeatWrapping);
  assert.equal(roughnessMap.colorSpace, THREE.NoColorSpace);
  assert.equal(roughnessMap.wrapS, THREE.RepeatWrapping);
  assert.equal(terrain.material.roughness, 0.94);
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

test('terrain uses the authored height, rock, lichen, and distant-ridge palette ramps', () => {
  assert.equal(TERRAIN_PALETTE.sand, '#d79c63');
  assert.equal(TERRAIN_PALETTE.beach, '#a67c59');
  assert.deepEqual(TERRAIN_PALETTE.mountain, ['#2f5c33', '#6c8f66', '#98a686']);
  assert.equal(TERRAIN_PALETTE.ridgeMist, '#8fae8e');
  assert.equal(TERRAIN_PALETTE.distantSky, '#3e7974');
  assert.equal(ART_DIRECTION_PALETTE.rock, '#5d4637');

  const steep = terrainColorFor(120, 70, 45, 0.73, 41041);
  assert.equal(steep.getHexString(), '5d4637', 'slopes steeper than 0.72 resolve to the specified rock');
  const upperShelf = terrainColorFor(120, 70, 45, 0.02, 41041);
  const exposedSlope = terrainColorFor(120, 70, 45, 0.4, 41041);
  const lichenColor = new THREE.Color(TERRAIN_PALETTE.mountain[2]);
  const colorDistance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  assert.ok(colorDistance(upperShelf, lichenColor) < colorDistance(exposedSlope, lichenColor), 'high upward-facing shelves receive lichen caps');

  const nearRidge = terrainColorFor(28, 16, 45, 0.18, 41041);
  const farRidge = terrainColorFor(380, 70, 45, 0.18, 41041);
  const ridgeMist = new THREE.Color(TERRAIN_PALETTE.ridgeMist);
  assert.ok(colorDistance(farRidge, ridgeMist) < colorDistance(nearRidge, ridgeMist), 'distant ridges blend into the authored mist tone');
});

test('terrain height sampling follows the rendered triangle surface exactly', (t) => {
  const geometry = createTerrainGeometry(41041, 32, 820);
  t.after(() => geometry.dispose());
  const { extent, step, segments, seed } = geometry.userData;
  const position = geometry.attributes.position;
  const stride = segments + 1;
  const half = extent / 2;
  const samplePoint = (cellX, cellZ, u, v) => ({
    x: -half + (cellX + u) * step,
    z: -half + (cellZ + v) * step
  });
  const h = (x, z) => position.getY(z * stride + x);

  const lowerTriangle = samplePoint(10, 13, 0.2, 0.3);
  const lowerExpected = h(10, 13) + 0.2 * (h(11, 13) - h(10, 13)) + 0.3 * (h(10, 14) - h(10, 13));
  const upperTriangle = samplePoint(17, 18, 0.75, 0.5);
  const upperExpected = 0.25 * h(17, 19) + 0.25 * h(18, 19) + 0.5 * h(18, 18);

  assert.ok(Math.abs(terrainSurfaceHeightAt(geometry, lowerTriangle.x, lowerTriangle.z) - lowerExpected) < 1e-6);
  assert.ok(Math.abs(terrainSurfaceHeightAt(geometry, upperTriangle.x, upperTriangle.z) - upperExpected) < 1e-6);
  assert.equal(terrainSurfaceHeightAt(geometry, -half, -half), h(0, 0));
  assert.equal(terrainSurfaceHeightAt(geometry, extent, extent), islandHeightAt(extent, extent, seed), 'outside the mesh falls back to the continuous seabed height');
});
