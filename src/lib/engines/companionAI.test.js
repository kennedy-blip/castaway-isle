import test from 'node:test';
import assert from 'node:assert/strict';
import {
  companionFollowPoint,
  companionOrDefault,
  createCompanionChoice,
  createCompanionRuntime,
  normalizeCompanion,
  setCompanionMode,
  stepCompanion
} from './companionAI.js';

test('companion choice is limited to dog or cat and normalizes saved follow mode', () => {
  assert.deepEqual(companionOrDefault(null), { species: 'dog', mode: 'follow' });
  assert.deepEqual(companionOrDefault({ species: 'cat', mode: 'stay' }), { species: 'cat', mode: 'stay' });
  assert.deepEqual(createCompanionChoice('dog'), { species: 'dog', mode: 'follow' });
  assert.deepEqual(createCompanionChoice('cat', { species: 'dog', mode: 'stay' }), { species: 'cat', mode: 'stay' });
  assert.equal(createCompanionChoice('parrot'), null);
  assert.equal(normalizeCompanion({ species: 'dog', mode: 'teleport' }).mode, 'follow');
  assert.deepEqual(setCompanionMode({ species: 'cat' }, 'stay'), { species: 'cat', mode: 'stay' });
  assert.deepEqual(setCompanionMode(null, 'stay'), null);
});

test('the follow point keeps the pet beside the player and visible in first-person', () => {
  const facingNorth = companionFollowPoint({ x: 0, z: 0, yaw: 0 });
  assert.ok(facingNorth.x < -1, 'the dog stays in a clear side lane instead of hiding behind the survivor');
  assert.ok(facingNorth.z > 0, 'the third-person follow point remains just behind the player');
  const facingEast = companionFollowPoint({ x: 0, z: 0, yaw: Math.PI / 2 });
  assert.ok(facingEast.z < -1, 'the side offset rotates with the player instead of staying on a world axis');
  const firstPerson = companionFollowPoint({ x: 0, z: 0, yaw: 0, firstPerson: true });
  assert.ok(firstPerson.z < -2.8 && firstPerson.x < 0, 'first-person places the pet ahead-left within the player view');
  const horizontalAngle = Math.atan2(Math.abs(firstPerson.x), Math.abs(firstPerson.z));
  const narrowPortraitHalfFov = Math.atan(Math.tan(25 * Math.PI / 180) * (9 / 16));
  assert.ok(horizontalAngle < narrowPortraitHalfFov, 'the companion remains on-screen at minimum field of view in a portrait viewport');
  const horizontalDistance = Math.hypot(firstPerson.x, firstPerson.z);
  const catCenterAngle = Math.atan2(1.57 - 0.78 / 2, horizontalDistance);
  assert.ok(catCenterAngle < 25 * Math.PI / 180, 'the smaller cat silhouette clears the lower edge at the minimum vertical field of view');
});

test('dog and cat catch up smoothly, stay on safe ground, and obey a stay command', () => {
  const heightAt = () => 5;
  const player = { x: 0, z: 0, yaw: 0, y: 5, swimming: false };
  let pet = createCompanionRuntime(player, heightAt);
  for (let frame = 0; frame < 360; frame += 1) {
    player.x += 0.035;
    player.z -= 0.02;
    pet = stepCompanion(pet, player, { dt: 1 / 60, species: 'dog', heightAt });
  }
  const wanted = companionFollowPoint(player);
  assert.ok(Math.hypot(pet.x - wanted.x, pet.z - wanted.z) < 0.8, 'the dog settles back into its follow position');
  assert.ok(pet.y > 5, 'the pet remains planted just above the sampled ground');

  const parked = { ...pet };
  const movedPlayer = { ...player, x: player.x + 30, z: player.z + 12 };
  const still = stepCompanion(parked, movedPlayer, { dt: 1 / 60, mode: 'stay', heightAt });
  assert.deepEqual([still.x, still.y, still.z], [parked.x, parked.y, parked.z]);
  let cat = still;
  for (let frame = 0; frame < 360; frame += 1) cat = stepCompanion(cat, movedPlayer, { dt: 1 / 60, species: 'cat', mode: 'follow', heightAt });
  assert.ok(Math.hypot(cat.x - companionFollowPoint(movedPlayer).x, cat.z - companionFollowPoint(movedPlayer).z) < 0.8, 'a cat follows after being called back');
});

test('a companion will not step into water when the player reaches a flooded edge', () => {
  const heightAt = (x, z) => z < -3 ? 0 : 4;
  const player = { x: 0, z: 0, yaw: 0, y: 4 };
  let pet = createCompanionRuntime(player, heightAt, 0);
  const start = { x: pet.x, z: pet.z };
  const swimmingPlayer = { x: 0, z: -18, yaw: 0, y: 0, swimming: true };
  for (let frame = 0; frame < 240; frame += 1) {
    pet = stepCompanion(pet, swimmingPlayer, { dt: 1 / 60, heightAt, seaLevel: 0 });
  }
  assert.ok(heightAt(pet.x, pet.z) > 0.7, 'the pet waits on the last safe ground instead of sinking');
  assert.ok(Number.isFinite(start.x + start.z));
});

test('a supported companion can stay close while the survivor swims or rides a raft', () => {
  const player = { x: 0, z: 0, yaw: 0 };
  let pet = createCompanionRuntime(player, () => 4);
  const swimmer = { x: 5, z: -4, yaw: Math.PI / 3 };
  for (let frame = 0; frame < 120; frame += 1) {
    pet = stepCompanion(pet, swimmer, { dt: 1 / 60, supported: true, supportY: 2.2 });
  }
  assert.ok(Math.hypot(pet.x - companionFollowPoint(swimmer).x, pet.z - companionFollowPoint(swimmer).z) < 0.8);
  assert.ok(Math.abs(pet.y - 2.225) < 1e-8);
});
