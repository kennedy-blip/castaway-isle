import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const oceanShader = readFileSync(new URL('../../shaders/ocean_island.glsl', import.meta.url), 'utf8');

test('ocean shader uses a GLSL ES-compatible tanh approximation and split markers', () => {
  assert.match(oceanShader, /float tanhApprox\(/);
  assert.doesNotMatch(oceanShader, /\btanh\s*\(/);
  assert.match(oceanShader, /##VERTEX[\s\S]*##FRAGMENT/);
});
