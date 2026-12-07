import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clampFirstPersonEntryPitch, firstPersonCameraPose, geometrySafeCameraPosition, keepCameraAboveGround, pushCameraOutOfGeometry, terrainSafeCameraPosition, terrainSafeFirstPersonCameraPose } from './cameraRig.js';

test('terrain-safe camera keeps the requested position over clear ground', () => {
  const target = { x: 0, y: 2, z: 0 };
  const desired = { x: 8, y: 3.5, z: 0 };
  assert.deepEqual(terrainSafeCameraPosition(target, desired, () => 0), desired);
});

test('camera boom pulls in before an intervening ridge and the final camera stays above ground', () => {
  const target = { x: 0, y: 2, z: 0 };
  const desired = { x: 8, y: 2, z: 0 };
  const hill = (x) => (x >= 3 && x <= 4 ? 4 : 0);
  const safe = terrainSafeCameraPosition(target, desired, (x) => hill(x), { clearance: 0.55, sampleSpacing: 1 });

  assert.ok(safe.x > 0 && safe.x < 3, 'camera is moved toward the player before the ridge');
  for (let x = 0.5; x <= safe.x; x += 0.5) {
    const t = x / 8;
    const y = target.y + (safe.y - target.y) * t / (safe.x / 8);
    assert.ok(y >= hill(x) + 0.55 - 1e-9, `camera line clears terrain at x=${x}`);
  }
  assert.deepEqual(keepCameraAboveGround({ x: 2, y: 0.2, z: 1 }, () => 3), { x: 2, y: 3.55, z: 1 });
});

test('geometry-safe camera booms pull in before solid meshes and push near-field clipping clear', () => {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 0.1),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  );
  wall.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const safe = geometrySafeCameraPosition({ x: 0, y: 0, z: 2 }, { x: 0, y: 0, z: -2 }, raycaster, [wall], { clearance: 0.2 });
  assert.ok(safe.z > 0.05, 'the camera boom stops on the near side of the wall');

  const solid = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  );
  solid.updateMatrixWorld(true);
  const pushed = pushCameraOutOfGeometry({ x: 0, y: 0, z: 0.95 }, raycaster, [solid], { radius: 0.15 });
  assert.ok(pushed.z > 1.14, 'a first-person camera inside a mesh is pushed beyond its surface');
  wall.geometry.dispose();
  wall.material.dispose();
  solid.geometry.dispose();
  solid.material.dispose();
});

test('camera collision helpers restore raycaster near/far limits when a mesh query fails', () => {
  const raycaster = new THREE.Raycaster();
  raycaster.near = 0.3;
  raycaster.far = 80;
  raycaster.intersectObjects = () => { throw new Error('synthetic raycast failure'); };

  assert.throws(
    () => geometrySafeCameraPosition({ x: 0, y: 1, z: 2 }, { x: 0, y: 1, z: -2 }, raycaster, [{}]),
    /synthetic raycast failure/
  );
  assert.equal(raycaster.near, 0.3);
  assert.equal(raycaster.far, 80);
  assert.throws(
    () => pushCameraOutOfGeometry({ x: 0, y: 1, z: 0 }, raycaster, [{}]),
    /synthetic raycast failure/
  );
  assert.equal(raycaster.near, 0.3);
  assert.equal(raycaster.far, 80);
});

test('terrain-safe first-person pose recovers stale on-foot heights without lifting swimmers or airborne players', () => {
  const heightAt = () => 5;
  const staleOnFoot = terrainSafeFirstPersonCameraPose({ x: 0, y: -3, z: 0, swimming: false }, 0, -0.13, heightAt);
  assert.equal(staleOnFoot.target.y, 5 + 1.57);
  assert.ok(staleOnFoot.position.y > 5 + 0.48, 'the eye remains clear of the terrain');

  const airborne = terrainSafeFirstPersonCameraPose({ x: 0, y: 7, z: 0, swimming: false }, 0, 0, heightAt);
  assert.equal(airborne.target.y, 7 + 1.57, 'a valid airborne save keeps its higher player height');

  const swimmer = terrainSafeFirstPersonCameraPose({ x: 0, y: -3, z: 0, swimming: true }, 0, 0, heightAt);
  assert.equal(swimmer.target.y, -3 + 1.57, 'underwater movement remains terrain-independent');
});

test('first-person entry clamps pitch carried from an extreme third-person camera angle', () => {
  assert.equal(clampFirstPersonEntryPitch(-0.58), -0.12);
  assert.equal(clampFirstPersonEntryPitch(0.34), 0.34);
  assert.equal(clampFirstPersonEntryPitch(0.6), 0.35);
  assert.equal(clampFirstPersonEntryPitch(Number.NaN), 0);
});

test('first-person camera pose keeps eye height, yaw, pitch and terrain clearance consistent', () => {
  const player = { x: 12, y: 7.5, z: -4 };
  const yaw = Math.PI / 3;
  const pitch = -0.13;
  const pose = firstPersonCameraPose(player, yaw, pitch);
  const ground = () => player.y;
  const camera = terrainSafeCameraPosition(pose.target, pose.position, ground, { clearance: 0.48 });
  const grounded = keepCameraAboveGround(camera, ground, 0.48);

  assert.equal(pose.target.y, player.y + 1.57);
  assert.ok(Math.abs(Math.hypot(pose.position.x - pose.target.x, pose.position.z - pose.target.z) - 0.06 * Math.cos(pitch)) < 1e-12);
  assert.ok(pose.lookAt.x > pose.target.x);
  assert.ok(pose.lookAt.z < pose.target.z);
  assert.ok(Number.isFinite(grounded.x) && Number.isFinite(grounded.y) && Number.isFinite(grounded.z));
  assert.ok(grounded.y >= ground() + 0.48);
});
