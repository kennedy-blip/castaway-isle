import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { carveFreshwaterBasins } from './islandEcology.js';
import { createTerrain, terrainSurfaceHeightAt } from './terrain.js';
import {
  carveWaterfallChannel,
  createWaterfallVisuals,
  sampleWaterfallProfile,
  updateWaterfallVisuals,
  WATERFALL_SITE
} from './waterfallVisuals.js';

test('the Rainwood falls carve a real ledge and assemble a curtain, plunge pool, rocks, spray, and spring outflow', (t) => {
  const terrain = createTerrain(41041);
  t.after(() => {
    terrain.geometry.dispose();
    terrain.material.map?.dispose();
    terrain.material.normalMap?.dispose();
    terrain.material.dispose();
  });
  const spring = carveFreshwaterBasins(terrain.geometry, { seed: 41041 }).find((pond) => pond.id === 'veilwater-spring');
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain.geometry, x, z);
  const before = sampleWaterfallProfile(heightAt);
  const beforeLip = heightAt(WATERFALL_SITE.x, WATERFALL_SITE.lipZ);
  const carving = carveWaterfallChannel(terrain.geometry, heightAt);
  const after = sampleWaterfallProfile(heightAt);
  const afterLip = heightAt(WATERFALL_SITE.x, WATERFALL_SITE.lipZ);
  assert.ok(carving.carvedVertices > 0);
  assert.ok(afterLip < beforeLip - 5, 'the downstream side of the grid-aligned lip is cut below the upstream bank');
  assert.ok(Math.abs(after.crestHeight - before.crestHeight) < 1e-6, 'the high bank above the lip remains intact');
  assert.ok(after.crestHeight - after.plungeHeight > 8, 'the carved lip opens into a substantial terrain drop');
  assert.ok(after.plungeHeight < before.plungeHeight - 0.6, 'the foot becomes a shallow plunge basin');

  const scene = new THREE.Scene();
  const falls = createWaterfallVisuals(scene, heightAt, { spring });
  assert.ok(falls);
  assert.equal(falls.profile.x, WATERFALL_SITE.x);
  assert.equal(falls.mainSheet.name, 'falling water curtain');
  assert.equal(falls.pool.name, 'clear plunge pool at the waterfall foot');
  assert.equal(falls.outflow.name, 'clear outflow from the falls to Veilwater Spring');
  assert.ok(falls.outflow.geometry.attributes.position.count > 140, 'the stream ribbon follows the terrain into the spring');
  assert.deepEqual(falls.flowRoute.at(-1), { x: spring.x, z: spring.z });
  assert.ok(falls.stones.length >= 16);
  assert.equal(falls.mist.length, 22);
  updateWaterfallVisuals(falls, 3.5);
  assert.equal(falls.time, 3.5);
  assert.equal(falls.shaderTime, 3.5);
  assert.ok(falls.light.intensity > 0.25);
  updateWaterfallVisuals(falls, 4, { reducedMotion: true, reduceFlashes: true });
  assert.equal(falls.time, 4);
  assert.equal(falls.shaderTime, 0, 'reduced motion freezes animated water streaks');
  assert.equal(falls.light.intensity, 0.28, 'reduced-flash mode removes the light pulse');
  assert.equal(scene.children.some((object) => object.name.includes('stepped cascade')), true);
  for (const object of scene.children) {
    object.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
        else child.material?.dispose();
      }
    });
  }
});

test('waterfall creation safely skips flat or invalid terrain profiles', () => {
  const scene = new THREE.Scene();
  assert.deepEqual(sampleWaterfallProfile(() => 4), { ...WATERFALL_SITE, crestHeight: 4, plungeHeight: 4, fallHeight: 0 });
  assert.equal(createWaterfallVisuals(scene, () => 4), null);
  assert.equal(createWaterfallVisuals(scene, () => NaN), null);
});
