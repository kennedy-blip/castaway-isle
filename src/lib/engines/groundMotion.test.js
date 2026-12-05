import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDED_STEP_DOWN, stepGroundMotion } from './groundMotion.js';

const FIXED_STEP = 1 / 60;

test('grounded movement follows gentle declines but falls from a ledge', () => {
  const gentle = stepGroundMotion({ y: 10, vy: 0, grounded: true }, 9.8, { dt: FIXED_STEP });
  assert.deepEqual(gentle, { y: 9.8, vy: 0, grounded: true });

  const ledge = stepGroundMotion({ y: 10, vy: 0, grounded: true }, 9, { dt: FIXED_STEP });
  assert.equal(ledge.grounded, false, 'a drop larger than the step-down allowance starts a fall');
  assert.ok(ledge.y < 10);
  assert.ok(ledge.y > 9, 'the player begins descending instead of teleporting to the lower ground');
  assert.equal(GROUNDED_STEP_DOWN, 0.45);
});

test('ground motion preserves jump and landing behavior', () => {
  const jumping = stepGroundMotion({ y: 4, vy: 0, grounded: true }, 4, { dt: FIXED_STEP, jump: true });
  assert.equal(jumping.grounded, false);
  assert.ok(jumping.y > 4);

  const landing = stepGroundMotion({ y: 0.1, vy: -8, grounded: false }, 0.01, { dt: FIXED_STEP });
  assert.deepEqual(landing, { y: 0.01, vy: 0, grounded: true });
});
