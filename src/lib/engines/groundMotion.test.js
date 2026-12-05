import test from 'node:test';
import assert from 'node:assert/strict';
import { COYOTE_TIME_SECONDS, GROUNDED_STEP_DOWN, motionEaseFactor, stepGroundMotion } from './groundMotion.js';

const FIXED_STEP = 1 / 60;

test('grounded movement follows gentle declines but falls from a ledge', () => {
  const gentle = stepGroundMotion({ y: 10, vy: 0, grounded: true }, 9.8, { dt: FIXED_STEP });
  assert.equal(gentle.y, 9.8);
  assert.equal(gentle.vy, 0);
  assert.equal(gentle.grounded, true);
  assert.equal(gentle.jumped, false);

  const ledge = stepGroundMotion({ y: 10, vy: 0, grounded: true }, 9, { dt: FIXED_STEP });
  assert.equal(ledge.grounded, false, 'a drop larger than the step-down allowance starts a fall');
  assert.ok(ledge.y < 10);
  assert.ok(ledge.y > 9, 'the player begins descending instead of teleporting to the lower ground');
  assert.equal(ledge.coyoteTime, COYOTE_TIME_SECONDS, 'leaving a ledge opens a short grace window');
  assert.equal(GROUNDED_STEP_DOWN, 0.45);
});

test('ground motion preserves jump and landing behavior while accepting a landing-buffered jump', () => {
  const jumping = stepGroundMotion({ y: 4, vy: 0, grounded: true }, 4, { dt: FIXED_STEP, jump: true });
  assert.equal(jumping.grounded, false);
  assert.equal(jumping.jumped, true);
  assert.ok(jumping.y > 4);

  const landing = stepGroundMotion({ y: 0.1, vy: -8, grounded: false }, 0.01, { dt: FIXED_STEP });
  assert.equal(landing.y, 0.01);
  assert.equal(landing.vy, 0);
  assert.equal(landing.grounded, true);
  assert.equal(landing.landed, true);

  const bufferedLanding = stepGroundMotion({ y: 0.1, vy: -8, grounded: false }, 0.01, { dt: FIXED_STEP, jump: true, bufferedJump: true });
  assert.equal(bufferedLanding.grounded, false, 'a jump pressed shortly before contact is accepted on landing');
  assert.equal(bufferedLanding.jumped, true);
  assert.equal(bufferedLanding.landed, true, 'landing feedback still fires when a buffered jump launches immediately');
  assert.equal(bufferedLanding.vy, 6.5);

  const heldLanding = stepGroundMotion({ y: 0.1, vy: -8, grounded: false }, 0.01, { dt: FIXED_STEP, jump: true });
  assert.equal(heldLanding.grounded, true, 'a held jump preserves the existing landing-tick result');
  assert.equal(heldLanding.jumped, false);
  assert.equal(heldLanding.landed, true);
});

test('coyote time permits a jump just after walking off a ledge', () => {
  const leftGround = stepGroundMotion({ y: 5, vy: 0, grounded: true }, 4, { dt: FIXED_STEP });
  const coyoteJump = stepGroundMotion(leftGround, 4, { dt: FIXED_STEP, jump: true });
  assert.equal(coyoteJump.jumped, true);
  assert.equal(coyoteJump.coyoteTime, 0);
  assert.equal(coyoteJump.grounded, false);
});

test('motion easing matches the existing 60 Hz blend and stays smooth at variable deltas', () => {
  assert.ok(Math.abs(motionEaseFactor(FIXED_STEP, 10) - FIXED_STEP * 10) < 1e-12);
  const small = motionEaseFactor(1 / 120, 10);
  const normal = motionEaseFactor(FIXED_STEP, 10);
  const stalled = motionEaseFactor(0.1, 10);
  assert.ok(small > 0 && small < normal);
  assert.ok(normal < stalled && stalled < 1, 'a slow frame eases instead of snapping all the way to target');
  assert.equal(motionEaseFactor(0, 10), 0);
});
