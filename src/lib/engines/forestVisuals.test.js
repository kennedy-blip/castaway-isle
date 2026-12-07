import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SEASONAL_TREE_SPECIES } from './forestEcology.js';
import { createForestCanopyGeometry, createForestTrunkGeometry, createForestVisuals, setForestVisualQuality, updateForestVisuals } from './forestVisuals.js';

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
    yaw: index * 0.4, scale: 1, height: 7, sizeClass: index === 0 ? 'sapling' : 'tall', phase: index * 0.8
  }));
  const visuals = createForestVisuals(scene, trees, { day: 1 });
  assert.equal(visuals.batches.length, SEASONAL_TREE_SPECIES.length);
  assert.ok(visuals.batches.every(({ trunk, branches, canopy }) => trunk.isInstancedMesh && branches.isInstancedMesh && canopy.isInstancedMesh));
  assert.equal(scene.children.length, SEASONAL_TREE_SPECIES.length * 3, 'the grove uses three shared draw batches per species');
  assert.equal(visuals.season, 'wet-flush');
  assert.ok(visuals.batches.every(({ trunk }) => trunk.geometry.attributes.color.count === trunk.geometry.attributes.position.count));
  const miombo = visuals.batches.find((batch) => batch.species === 'miombo');
  assert.ok(miombo.canopy.geometry.userData.canopyLayers >= 2, 'full-quality crowns retain multiple layered skirts');
  assert.ok(miombo.canopy.geometry.attributes.aCanopyTeal.array.some((value) => value === 1), 'selected upper/outer crowns receive the cool teal tint');
  assert.equal(miombo.canopy.geometry.attributes.aSaplingInstance.getX(0), 1);
  assert.equal(miombo.canopy.material.userData.saplingColor, '#6d9767');
  const canopyShader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <color_fragment>\n}'
  };
  miombo.canopy.material.onBeforeCompile(canopyShader, {});
  assert.match(canopyShader.fragmentShader, /vCanopySapling/);
  assert.match(canopyShader.fragmentShader, /diffuseColor\.rgb = mix/);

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
  assert.equal(setForestVisualQuality(visuals, 'eco'), true);
  assert.equal(scene.children.length, SEASONAL_TREE_SPECIES.length * 3, 'quality changes do not add draw batches');
  assert.ok(visuals.batches.every((batch) => batch.canopy.geometry.userData.canopyLayers === 1), 'Eco keeps one canopy skirt per species');
  assert.equal(setForestVisualQuality(visuals, 'balanced'), true);
  assert.ok(visuals.batches.every((batch) => batch.canopy.geometry.userData.canopyLayers >= 2));
});

test('forest trunk rings and layered canopy geometry retain flares, bands, palette colors, and bounded silhouettes', (t) => {
  const trunk = createForestTrunkGeometry('baobab');
  const single = createForestCanopyGeometry('miombo', 1);
  const layered = createForestCanopyGeometry('miombo', 3);
  t.after(() => { trunk.dispose(); single.dispose(); layered.dispose(); });

  assert.equal(trunk.userData.rings, 12);
  assert.equal(trunk.userData.flaredBase, true);
  assert.equal(trunk.userData.ringBands, true);
  assert.equal(trunk.attributes.color.count, trunk.attributes.position.count);
  assert.equal(single.userData.canopyLayers, 1);
  assert.equal(layered.userData.canopyLayers, 3);
  assert.ok(layered.attributes.position.count > single.attributes.position.count * 2.5);
  assert.ok(layered.boundingSphere.radius > 0 && layered.boundingSphere.radius < 3.5, 'the crown stays readable as one compact silhouette');
});
