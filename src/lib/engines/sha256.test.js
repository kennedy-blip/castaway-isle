import test from 'node:test';
import assert from 'node:assert/strict';
import { SHA256 } from './sha256.js';

test('SHA256 hashes short and streaming chunks correctly', () => {
  assert.equal(new SHA256().update('abc').digest(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const hash = new SHA256();
  hash.update(new TextEncoder().encode('a'));
  hash.update(new TextEncoder().encode('bc'));
  assert.equal(hash.digest(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
