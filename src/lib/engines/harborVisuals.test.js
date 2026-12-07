import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRowboatState } from './rowboatPhysics.js';
import { createHarborFerryService, HARBOR_PLAYER_START } from './harborFerry.js';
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

test('bright locator pennants keep both moored boats in view from the harbor approach', (t) => {
  const scene = new THREE.Scene();
  t.after(() => disposeScene(scene));
  const playerBoat = createRowboatState({ x: 4.2, y: -0.72, z: 241, moored: true });
  const service = createHarborFerryService({ heightAt: () => 0.8 });
  service.boat.y = 0.01;
  const visuals = createHarborVisuals(scene, () => 0.8, { playerBoat, ferryBoat: service.boat });
  const playerY = 0.814;
  const pitch = -0.13;
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1800);
  camera.position.set(
    HARBOR_PLAYER_START.x - Math.sin(HARBOR_PLAYER_START.heading * Math.PI / 180) * Math.cos(pitch) * 7.7,
    playerY + 2.1 + Math.sin(pitch) * 7.7,
    HARBOR_PLAYER_START.z + Math.cos(HARBOR_PLAYER_START.heading * Math.PI / 180) * Math.cos(pitch) * 7.7
  );
  camera.lookAt(HARBOR_PLAYER_START.x, playerY + 1.28, HARBOR_PLAYER_START.z);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);

  const pennants = [visuals.ferryBoat, visuals.playerBoat].map((boat) => {
    const pennant = boat.group.getObjectByName('high-visibility harbor pennant');
    assert.ok(pennant, `${boat.group.name} has a locator pennant`);
    return pennant.getWorldPosition(new THREE.Vector3()).project(camera);
  });
  for (const position of pennants) {
    assert.ok(position.x > -1 && position.x < 1 && position.y > -1 && position.y < 1,
      'both pennants project inside the opening 16:9 camera view');
  }
});
