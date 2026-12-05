import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateEcology, ECOLOGY_SPECIES } from './ecologyMirror.js';

test('ecology mirror is deterministic and respects population bounds', () => {
  const first = simulateEcology({}, 7);
  const second = simulateEcology({}, 7);
  assert.deepEqual(first, second);
  for (const [species, data] of Object.entries(ECOLOGY_SPECIES)) {
    assert.ok(first[species] >= 0);
    assert.ok(first[species] < data.capacity * 1.5);
  }
});
