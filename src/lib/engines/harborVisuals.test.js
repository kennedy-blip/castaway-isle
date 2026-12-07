import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRowboatState } from './rowboatPhysics.js';
import { createHarborFerryService } from './harborFerry.js';
import { createHarborVisuals } from './harborVisuals.js';

function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) if (material) materials.add(material);
  });
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

test('the harbor builds two timber piers, a player skiff, and a permanent ferry with animated oars', (t) => {
  const scene = new THREE.Scene();
  t.after(() => disposeScene(scene));
  const playerBoat = createRowboatState({ x: 0, y: 0.1, z: 241, moored: true });
  const service = createHarborFerryService({ heightAt: () => 8 });
  const visuals = createHarborVisuals(scene, () => 8, { playerBoat, ferryBoat: service.boat });
  assert.equal(visuals.docks.length, 2);
  assert.equal(visuals.playerBoat.group.name, 'loaner shoreline rowboat');
  assert.equal(visuals.ferryBoat.group.name, 'permanent harbor ferry · two-oarsman skiff');
  assert.ok(scene.children.some((object) => object.name.includes('South Shoal Harbor timber landing')));
  assert.ok(scene.children.some((object) => object.name.includes('Satellite-islet Landing timber landing')));

  visuals.update({
    playerState: { ...playerBoat, x: 5, y: 1, z: 12, yaw: Math.PI / 2, oarPhase: 2.4, moored: false },
    ferryState: { ...service.boat, x: -15, y: 0.7, z: 30, yaw: -0.6, oarPhase: 4.3, moored: false },
    elapsed: 3
  });
  assert.deepEqual(visuals.playerBoat.group.position.toArray(), [5, 1, 12]);
  assert.deepEqual(visuals.ferryBoat.group.position.toArray(), [-15, 0.7, 30]);
  assert.ok(Math.abs(visuals.playerBoat.group.rotation.y + Math.PI / 2) < 1e-9, 'the skiff bow follows the rowing heading');
  assert.ok(visuals.playerBoat.oars.some((oar) => Math.abs(oar.rotation.y) > 0.05), 'oars visibly cycle while the skiff moves');
});
