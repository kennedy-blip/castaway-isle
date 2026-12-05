import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeIslandSeed, decodeIslandSeed } from './shareCodes.js';

test('island share codes round-trip and reject tampering', () => {
  const code = encodeIslandSeed('reef-41', { assist: 'calm' });
  assert.deepEqual(decodeIslandSeed(code), { seed: 'reef-41', v: 1, assist: 'calm' });
  assert.throws(() => decodeIslandSeed(code.slice(0, -1) + 'A'));
});
