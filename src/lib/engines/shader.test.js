import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const oceanShader = readFileSync(new URL('../../shaders/ocean_island.glsl', import.meta.url), 'utf8');

test('ocean shader uses portable GLSL, split stages, and time-of-day distance fog', () => {
  assert.match(oceanShader, /float tanhApprox\(/);
  assert.doesNotMatch(oceanShader, /\btanh\s*\(/);
  assert.match(oceanShader, /##VERTEX[\s\S]*##FRAGMENT/);
  assert.match(oceanShader, /uniform vec3 uFogColor/);
  assert.match(oceanShader, /uniform float uFogDensity/);
  assert.match(oceanShader, /float distanceFog = 1\.0 - exp\(-uFogDensity \* uFogDensity/);
  assert.match(oceanShader, /color = mix\(color, uFogColor, clamp\(distanceFog/);
});
