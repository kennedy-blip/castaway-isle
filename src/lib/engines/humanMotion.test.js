import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN_MOVE_SPEED, playerMoveSpeed, selectHumanMotion } from './humanMotion.js';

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
