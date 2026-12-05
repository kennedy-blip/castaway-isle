import test from 'node:test';
import assert from 'node:assert/strict';
import { GRASS_WIND_UNIFORM, setGrassWindTime } from './foliageWind.js';

test('grass wind animation updates its declared shader uniform safely', () => {
  const shader = { uniforms: { [GRASS_WIND_UNIFORM]: { value: 0 } } };

  assert.equal(setGrassWindTime(shader, 12.5), true);
  assert.equal(shader.uniforms[GRASS_WIND_UNIFORM].value, 12.5);
  assert.equal(setGrassWindTime(null, 20), false);
  assert.equal(setGrassWindTime({ uniforms: {} }, 20), false);
});
