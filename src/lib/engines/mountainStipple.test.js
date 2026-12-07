import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CANOPY_COVERAGE_HEIGHT } from './forestEcology.js';
import { createMountainStipple, setMountainStippleQuality } from './mountainStipple.js';

test('above-treeline stipple is a single cheap instance batch and is disabled on Eco', (t) => {
  const scene = new THREE.Scene();
  const mesh = createMountainStipple(scene, [
    { x: -4, y: 28, z: 2, yaw: 0, phase: 1 },
    { x: 8, y: 34, z: -7, yaw: 1.3, phase: 2.4 },
    { x: -12, y: 47, z: 6, yaw: 2.7, phase: 4.8 }
  ], { quality: 'balanced' });
  t.after(() => {
    mesh?.geometry.dispose();
    mesh?.material.dispose();
  });

  assert.ok(mesh?.isInstancedMesh);
  assert.equal(scene.children.length, 1, 'all alpine flecks share a single draw batch');
  assert.equal(mesh.count, 2, 'only positions above the 30-unit canopy limit are stippled');
  assert.equal(mesh.userData.treeline, CANOPY_COVERAGE_HEIGHT);
  assert.equal(mesh.visible, true);
  assert.equal(setMountainStippleQuality(mesh, 'eco'), true);
  assert.equal(mesh.visible, false, 'Eco disables the stipple batch');
  assert.equal(setMountainStippleQuality(mesh, 'balanced'), true);
  assert.equal(mesh.visible, true);
  assert.equal(createMountainStipple(new THREE.Scene(), [{ x: 0, y: 30, z: 0 }]), null, 'the canopy limit itself stays below the alpine stipple');
});
