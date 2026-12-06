import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SEASONAL_TREE_SPECIES } from './forestEcology.js';
import { createForestVisuals, updateForestVisuals } from './forestVisuals.js';

test('tropical woodland species use instanced trunks, branching crowns, and seasonal canopy coverage', (t) => {
  const scene = new THREE.Scene();
  t.after(() => {
    for (const object of scene.children) {
      object.traverse((child) => {
        if (!child.isMesh) return;
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
        else child.material?.dispose();
      });
    }
  });
  const trees = SEASONAL_TREE_SPECIES.map((species, index) => ({
    id: `forest-test-${species}`, species, x: index * 12, y: 18, z: -12,
    yaw: index * 0.4, scale: 1, phase: index * 0.8
  }));
  const visuals = createForestVisuals(scene, trees, { day: 1 });
  assert.equal(visuals.batches.length, SEASONAL_TREE_SPECIES.length);
  assert.ok(visuals.batches.every(({ trunk, branches, canopy }) => trunk.isInstancedMesh && branches.isInstancedMesh && canopy.isInstancedMesh));
  assert.equal(scene.children.length, SEASONAL_TREE_SPECIES.length * 3, 'the grove uses three shared draw batches per species');
  assert.equal(visuals.season, 'wet-flush');

  updateForestVisuals(visuals, 4, 64);
  assert.equal(visuals.season, 'dry-season');
  const baobab = visuals.batches.find((batch) => batch.species === 'baobab');
  const fig = visuals.batches.find((batch) => batch.species === 'wild-fig');
  const baobabScale = new THREE.Vector3();
  const figScale = new THREE.Vector3();
  const baobabMatrix = new THREE.Matrix4();
  const figMatrix = new THREE.Matrix4();
  baobab.canopy.getMatrixAt(0, baobabMatrix);
  fig.canopy.getMatrixAt(0, figMatrix);
  baobabMatrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), baobabScale);
  figMatrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), figScale);
  assert.ok(baobabScale.y < 0.1, 'dry-season baobabs shed nearly all foliage');
  assert.ok(figScale.y > 0.9, 'wild figs retain a broad year-round canopy');
  assert.ok(baobab.canopy.boundingSphere.radius > 0);
});
