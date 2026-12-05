import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInstancedResourceBatches, setInstancedResourceColor, setInstancedResourceVisible } from './instancedResources.js';

function resource(type, x) {
  return {
    position: new THREE.Vector3(x, 1, 2),
    rotation: new THREE.Euler(0, 0.4, 0),
    scale: new THREE.Vector3(1.2, 1.2, 1.2),
    userData: { resource: type, available: true }
  };
}

test('gatherables batch into one mesh per type while keeping independent instance transforms', () => {
  const scene = new THREE.Scene();
  const nodes = [resource('stick', 1), resource('stick', 8), resource('stone', 14)];
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: '#fff' });
  const batches = createInstancedResourceBatches(scene, nodes, {
    geometries: { stick: geometry, stone: geometry },
    materials: { stick: material, stone: material }
  });

  assert.equal(batches.batchCount, 2);
  assert.equal(batches.instanceCount, 3);
  assert.equal(scene.children.filter((child) => child.isInstancedMesh).length, 2);
  assert.deepEqual(batches.meshes.map((mesh) => mesh.count), [2, 1]);
  assert.equal(nodes[0].mesh, nodes[1].mesh);
  assert.notEqual(nodes[0].mesh, nodes[2].mesh);
  const matrix = new THREE.Matrix4();
  nodes[1].mesh.getMatrixAt(nodes[1].instanceId, matrix);
  assert.equal(matrix.elements[12], 8);
  assert.ok(nodes[1].mesh.boundingSphere);
  geometry.dispose();
  material.dispose();
});

test('resource availability hides one instance without losing its logical position or transform', () => {
  const scene = new THREE.Scene();
  const nodes = [resource('fiber', 5), resource('fiber', 12)];
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial();
  createInstancedResourceBatches(scene, nodes, { geometries: { fiber: geometry }, materials: { fiber: material } });

  assert.equal(setInstancedResourceVisible(nodes[0], false), true);
  assert.equal(nodes[0].userData.available, false);
  assert.equal(nodes[0].position.x, 5);
  const matrix = new THREE.Matrix4();
  nodes[0].mesh.getMatrixAt(nodes[0].instanceId, matrix);
  assert.deepEqual(matrix.elements.slice(0, 16), new THREE.Matrix4().makeScale(0, 0, 0).elements);
  nodes[0].mesh.getMatrixAt(nodes[1].instanceId, matrix);
  assert.equal(matrix.elements[12], 12, 'the neighboring instance remains visible');

  assert.equal(setInstancedResourceVisible(nodes[0], true), true);
  nodes[0].mesh.getMatrixAt(nodes[0].instanceId, matrix);
  assert.equal(matrix.elements[12], 5);
  assert.equal(nodes[0].userData.available, true);
  geometry.dispose();
  material.dispose();
});

test('resource highlight colors are stored per instance rather than changing a whole batch', () => {
  const scene = new THREE.Scene();
  const nodes = [resource('shell', 2), resource('shell', 4)];
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial();
  createInstancedResourceBatches(scene, nodes, { geometries: { shell: geometry }, materials: { shell: material } });

  assert.equal(setInstancedResourceColor(nodes[0], new THREE.Color(1, 0.5, 0.25)), true);
  const color = new THREE.Color();
  nodes[0].mesh.getColorAt(nodes[0].instanceId, color);
  assert.ok(Math.abs(color.g - 0.5) < 1e-6);
  nodes[1].mesh.getColorAt(nodes[1].instanceId, color);
  assert.equal(color.r, 1);
  assert.equal(color.g, 1);
  geometry.dispose();
  material.dispose();
});
