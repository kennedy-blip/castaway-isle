import test from 'node:test';
import assert from 'node:assert/strict';
import { getHumanFacingYaw, HUMAN_MOVE_SPEED, playerMoveSpeed, selectHumanMotion, turnHumanYaw } from './humanMotion.js';

test('human-scale movement keeps walk, sprint, crouch and swim speeds distinct', () => {
  assert.equal(playerMoveSpeed(), HUMAN_MOVE_SPEED.walk);
  assert.equal(playerMoveSpeed({ sprinting: true }), HUMAN_MOVE_SPEED.sprint);
  assert.equal(playerMoveSpeed({ crouching: true }), HUMAN_MOVE_SPEED.crouch);
  assert.equal(playerMoveSpeed({ swimming: true }), HUMAN_MOVE_SPEED.swim);
  assert.equal(playerMoveSpeed({ swimming: true, diving: true }), HUMAN_MOVE_SPEED.dive);
});

test('locomotion chooses idle, walk, run and jump clips with speed-matched playback', () => {
  assert.deepEqual(selectHumanMotion({ speed: 0 }), { clip: 'Idle', timeScale: 1, loop: true, state: 'idle' });
  assert.equal(HUMAN_MOVE_SPEED.walk, 1.35, 'normal walking is calibrated near a healthy adult usual pace');
  const walking = selectHumanMotion({ speed: HUMAN_MOVE_SPEED.walk });
  assert.equal(walking.clip, 'Walking_A');
  assert.ok(walking.timeScale >= 0.9 && walking.timeScale < 1, 'walk-cycle cadence stays near its authored rate');
  const running = selectHumanMotion({ speed: 4.4, sprinting: true });
  assert.equal(running.clip, 'Running_A');
  assert.ok(running.timeScale > 1);
  assert.deepEqual(selectHumanMotion({ speed: 2, grounded: false }), { clip: 'Jump_Full_Short', timeScale: 1, loop: false, state: 'air' });
});

test('human facing follows forward, backward, and lateral movement while staying put at rest', () => {
  const angularDistance = (left, right) => Math.abs(Math.atan2(Math.sin(left - right), Math.cos(left - right)));
  assert.ok(angularDistance(getHumanFacingYaw(0, -1), Math.PI) < 1e-12, 'forward on camera-relative -Z faces the character toward -Z');
  assert.ok(angularDistance(getHumanFacingYaw(0, 1), 0) < 1e-12, 'backward movement turns the character around');
  assert.ok(angularDistance(getHumanFacingYaw(1, 0), Math.PI / 2) < 1e-12, 'rightward strafing faces right');
  assert.ok(angularDistance(getHumanFacingYaw(-1, 0), -Math.PI / 2) < 1e-12, 'leftward strafing faces left');
  assert.equal(getHumanFacingYaw(0.01, 0.01), null, 'near-zero drift does not turn an idle character');
});

test('human turns smoothly along the shortest angle and does not rotate without elapsed time', () => {
  const angularDistance = (left, right) => Math.abs(Math.atan2(Math.sin(left - right), Math.cos(left - right)));
  const start = Math.PI - 0.1;
  const target = -Math.PI + 0.1;
  const turned = turnHumanYaw(start, target, 0.1);
  assert.ok(angularDistance(turned, target) < angularDistance(start, target), 'the model turns through the nearby 180-degree boundary');
  assert.equal(turnHumanYaw(start, target, 0), start);
  assert.equal(turnHumanYaw(0, Math.PI / 2, 1, 0), 0, 'a zero turn rate keeps the current heading');
});
