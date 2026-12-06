import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createClanCamps, updateClanCamps } from './clanCamps.js';
import { isPositionBlocked } from './worldCollision.js';

test('clan settlements contain enterable family homes and a communal hearth that lights at night', () => {
  const scene = new THREE.Scene();
  const settlements = createClanCamps(scene, () => 10);
  assert.equal(settlements.camps.length, 3);
  assert.equal(settlements.homes.length, 9, 'three household dwellings are built for each three-person clan');
  assert.ok(settlements.homes.every((home) => home.doorWidth >= 1.1 && home.obstacles.length === 5 && home.residentId && home.residentName));
  assert.equal(new Set(settlements.homes.map((home) => home.householdId)).size, 9, 'each open-door dwelling is assigned to one named household');
  assert.ok(settlements.obstacles.filter((obstacle) => obstacle.kind === 'home-wall').length >= 45);
  const home = settlements.homes[0];
  const localToWorld = (x, z) => ({
    x: home.center.x + Math.cos(home.group.rotation.y) * x + Math.sin(home.group.rotation.y) * z,
    z: home.center.z - Math.sin(home.group.rotation.y) * x + Math.cos(home.group.rotation.y) * z
  });
  const doorway = localToWorld(0, 1.85);
  const wall = localToWorld(-1.2, 1.85);
  assert.equal(isPositionBlocked(doorway.x, doorway.z, home.obstacles, { radius: 0.35, footY: 10 }), false, 'the front-center doorway remains walkable');
  assert.equal(isPositionBlocked(wall.x, wall.z, home.obstacles, { radius: 0.35, footY: 10 }), true, 'the adjacent wall still blocks entry');
  updateClanCamps(settlements, 4, 1, 0);
  assert.ok(settlements.camps.every((camp) => camp.hearth.flame.visible && camp.hearth.light.intensity > 0));
  updateClanCamps(settlements, 5, 1, 1);
  assert.ok(settlements.camps.every((camp) => !camp.hearth.flame.visible && camp.hearth.light.intensity === 0));
});
