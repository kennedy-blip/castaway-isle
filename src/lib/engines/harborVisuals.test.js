import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRowboatState } from './rowboatPhysics.js';
import { createHarborFerryService, HARBOR_PLAYER_START } from './harborFerry.js';
import { createHarborVisuals } from './harborVisuals.js';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { firstPersonCameraPose, geometrySafeCameraPosition, keepCameraAboveGround, pushCameraOutOfGeometry, terrainSafeCameraPosition } from './cameraRig.js';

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
  t.after(() => visuals.dispose());
  assert.equal(visuals.docks.length, 2);
  assert.equal(visuals.cameraColliders.length, visuals.docks.length * 4, 'camera collision uses four simple proxies per pier, not every visual plank');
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
  t.after(() => visuals.dispose());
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

test('first-person spawn is terrain-clamped and has camera clearance above the South Shoal dock', (t) => {
  const terrain = createTerrainGeometry(41041);
  t.after(() => terrain.dispose());
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  const scene = new THREE.Scene();
  t.after(() => disposeScene(scene));
  const visuals = createHarborVisuals(scene, heightAt);
  t.after(() => visuals.dispose());
  const ground = heightAt(HARBOR_PLAYER_START.x, HARBOR_PLAYER_START.z);
  const pose = firstPersonCameraPose(
    { x: HARBOR_PLAYER_START.x, y: ground, z: HARBOR_PLAYER_START.z },
    HARBOR_PLAYER_START.heading * Math.PI / 180,
    -0.13
  );
  const raycaster = new THREE.Raycaster();
  const cameraPosition = new THREE.Vector3();
  for (let frame = 0; frame < 120; frame += 1) {
    const terrainSafeDesired = terrainSafeCameraPosition(pose.target, pose.position, heightAt, { clearance: 0.48 });
    const geometrySafeDesired = geometrySafeCameraPosition(pose.target, terrainSafeDesired, raycaster, visuals.cameraColliders);
    cameraPosition.lerp(new THREE.Vector3(geometrySafeDesired.x, geometrySafeDesired.y, geometrySafeDesired.z), 1 - Math.exp(-18 / 60));
    const terrainSafePath = terrainSafeCameraPosition(pose.target, cameraPosition, heightAt, { clearance: 0.48 });
    const geometrySafePath = geometrySafeCameraPosition(pose.target, terrainSafePath, raycaster, visuals.cameraColliders);
    const safeFloor = keepCameraAboveGround(geometrySafePath, heightAt, 0.48);
    const safeGeometry = pushCameraOutOfGeometry(safeFloor, raycaster, visuals.cameraColliders, { radius: 0.16 });
    const safeFinal = keepCameraAboveGround(safeGeometry, heightAt, 0.48);
    cameraPosition.set(safeFinal.x, safeFinal.y, safeFinal.z);
  }
  const camera = { x: cameraPosition.x, y: cameraPosition.y, z: cameraPosition.z };
  const floorRay = new THREE.Raycaster(
    new THREE.Vector3(camera.x, camera.y, camera.z), new THREE.Vector3(0, -1, 0), 0, 5
  );
  const dockHit = floorRay.intersectObjects(visuals.cameraColliders, false)[0];

  assert.ok(Number.isFinite(ground));
  assert.ok(camera.y >= ground + 0.48 - 1e-6, 'the first-person eye stays above the sampled spawn terrain');
  assert.ok(dockHit && dockHit.distance > 0.16, 'the camera collision sphere clears the timber dock deck');
  assert.ok(Math.hypot(camera.x - pose.position.x, camera.y - pose.position.y, camera.z - pose.position.z) < 0.25,
    'the geometry push-out does not eject a valid spawn camera');
});
