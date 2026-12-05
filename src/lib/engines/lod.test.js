import test from 'node:test';
import assert from 'node:assert/strict';
import { isDistanceLodActive } from './lod.js';

test('distance LOD uses separate enter and exit radii to avoid boundary popping', () => {
  assert.equal(isDistanceLodActive(false, 117.9, 118, 132), true);
  assert.equal(isDistanceLodActive(false, 118, 118, 132), false);
  assert.equal(isDistanceLodActive(true, 125, 118, 132), true);
  assert.equal(isDistanceLodActive(true, 132, 118, 132), true);
  assert.equal(isDistanceLodActive(true, 132.1, 118, 132), false);
});

test('distance LOD fails closed for invalid and negative distances', () => {
  assert.equal(isDistanceLodActive(true, Number.NaN, 10, 12), false);
  assert.equal(isDistanceLodActive(true, -1, 10, 12), false);
});
