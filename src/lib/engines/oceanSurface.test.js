import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleOceanSurface } from './oceanSurface.js';

test('Gerstner ocean surface is deterministic and returns an upward normal', () => {
  const a = sampleOceanSurface(13.5, -7.2, 4.2);
  const b = sampleOceanSurface(13.5, -7.2, 4.2);
  assert.deepEqual(a, b);
  assert.ok(Number.isFinite(a.height));
  assert.ok(a.normal.y > 0);
});
