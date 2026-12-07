import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SEASONAL_TREE_SPECIES } from './forestEcology.js';
import { createForestVisuals, setForestVisualQuality } from './forestVisuals.js';
import { createMountainStipple, setMountainStippleQuality } from './mountainStipple.js';
import { createPalmVisuals, setPalmVisualQuality } from './palmVisuals.js';

test('layered vegetation stays within the +6 draw-call budget, including Eco quality swaps', (t) => {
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
  const palms = createPalmVisuals(scene, [{ x: 0, y: 5, z: 0, yaw: 0.3, scale: 1, height: 7.4, lean: 0.04, phase: 1.2 }]);
  const trees = SEASONAL_TREE_SPECIES.map((species, index) => ({
    species, x: index * 8, y: 18, z: -10, yaw: index * 0.4, scale: 0.9, height: 6.8, sizeClass: 'tall', phase: index
  }));
  const forest = createForestVisuals(scene, trees);
  const stipple = createMountainStipple(scene, [{ x: 30, y: 38, z: 8, yaw: 0.2, phase: 2.3 }]);
  const baselineBatches = 2 + SEASONAL_TREE_SPECIES.length * 3;
  const revisedBatches = scene.children.length;
  assert.equal(baselineBatches, 14);
  assert.equal(revisedBatches, 17, 'two split frond batches, coconuts and one alpine batch add only three calls over the old baseline');
  assert.ok(revisedBatches - baselineBatches <= 6);

  setPalmVisualQuality(palms, 'eco');
  setForestVisualQuality(forest, 'eco');
  setMountainStippleQuality(stipple, 'eco');
  assert.equal(scene.children.length, revisedBatches, 'quality changes reuse the same instanced draw batches');
  assert.equal(palms.upperFronds.count + palms.lowerFronds.count, 7);
  assert.ok(forest.batches.every((batch) => batch.canopy.geometry.userData.canopyLayers === 1));
  assert.equal(stipple.visible, false);
});
