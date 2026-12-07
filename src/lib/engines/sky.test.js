import test from 'node:test';
import assert from 'node:assert/strict';
import { blendSkyLighting, createLightningController, LIGHTING_STATES, skyLighting, WEATHER_TRANSITION_SECONDS } from './sky.js';
import { ART_DIRECTION_PALETTE } from './artDirectionPalette.js';

test('night lighting retains a dark baseline', () => {
  const lighting = skyLighting(0, 41, -12);
  assert.equal(lighting.ambient, LIGHTING_STATES.night.ambient);
  assert.equal(lighting.fogColor, '#14282e');
  assert.equal(lighting.skyTop, '#111c31');
  assert.equal(lighting.phase, 'night');
});

test('gold dawn uses the approved teal, mist, and sunlit sky swatches', () => {
  const dawn = skyLighting(6.2, 41, -12);
  assert.equal(LIGHTING_STATES.dawn.skyTop, ART_DIRECTION_PALETTE.skyTeal);
  assert.equal(LIGHTING_STATES.dawn.skyMiddle, ART_DIRECTION_PALETTE.ridgeMist);
  assert.equal(LIGHTING_STATES.dawn.skyHorizon, ART_DIRECTION_PALETTE.skyGold);
  assert.equal(dawn.skyHorizon, ART_DIRECTION_PALETTE.skyGold);
});

test('pre-sunrise twilight lifts the ambient floor and blends toward the dawn palette', () => {
  const lighting = skyLighting(5.5, 41, -12);
  assert.ok(lighting.twilight > 0.7);
  assert.ok(lighting.ambient > 0.38, `ambient was ${lighting.ambient}`);
  assert.equal(lighting.phase, 'dawn');
  assert.notEqual(lighting.fogColor, LIGHTING_STATES.night.fogColor);
  assert.notEqual(lighting.skyHorizon, LIGHTING_STATES.night.skyHorizon);
});

test('dawn and dusk stay readable with distinct warm palettes', () => {
  const dawn = skyLighting(5.5, 41, -12);
  const dusk = skyLighting(18.15, 41, -12);
  assert.equal(dawn.phase, 'dawn');
  assert.equal(dusk.phase, 'dusk');
  assert.ok(dawn.twilight > 0.7);
  assert.ok(dusk.twilight > 0.7);
  assert.ok(dawn.ambient > LIGHTING_STATES.night.ambient);
  assert.ok(dusk.ambient > LIGHTING_STATES.night.ambient);
  assert.notEqual(dawn.skyHorizon, dusk.skyHorizon);
  assert.notEqual(dawn.skyTop, dusk.skyTop);
  assert.ok(dawn.warmth > 0.3);
  assert.ok(dusk.warmth > 0.5);
});

test('daytime keeps its full key-light contribution and neutral grade', () => {
  const lighting = skyLighting(12, 41, -12);
  assert.equal(lighting.phase, 'day');
  assert.equal(lighting.twilight, 0);
  assert.ok(lighting.ambient > 1.1);
  assert.ok(lighting.sunIntensity > 2.5);
  assert.ok(lighting.saturation >= 1);
  assert.equal(LIGHTING_STATES.day.skyTop, ART_DIRECTION_PALETTE.skyTeal);
  assert.equal(LIGHTING_STATES.day.skyMiddle, ART_DIRECTION_PALETTE.ridgeMist);
});

test('squall and storm states deepen haze and cool/desaturate the daylight grade', () => {
  const clear = skyLighting(12, 41, -12, 'clear');
  const squall = skyLighting(12, 41, -12, 'squall');
  const storm = skyLighting(12, 41, -12, 'storm');
  assert.deepEqual(Object.keys(LIGHTING_STATES), ['dawn', 'day', 'dusk', 'night', 'squall', 'storm']);
  assert.ok(squall.fogDensity > clear.fogDensity);
  assert.ok(storm.fogDensity > squall.fogDensity);
  assert.ok(storm.ambient < clear.ambient);
  assert.ok(storm.sunIntensity < clear.sunIntensity);
  assert.ok(storm.coolness > clear.coolness);
  assert.ok(storm.saturation < clear.saturation);
  assert.ok(skyLighting(12, 41, -12, 'storm', 0.8).ambient > storm.ambient, 'lightning briefly lifts ambient illumination');
});

test('weather color and fog blends ease smoothly between presets over a short transition', () => {
  const clear = skyLighting(12, 41, -12, 'clear');
  const storm = skyLighting(12, 41, -12, 'storm');
  const start = blendSkyLighting(clear, storm, 0);
  const halfway = blendSkyLighting(clear, storm, 0.5);
  const complete = blendSkyLighting(clear, storm, 1);
  assert.equal(WEATHER_TRANSITION_SECONDS, 18);
  assert.equal(start.ambient, clear.ambient);
  assert.equal(complete.ambient, storm.ambient);
  assert.ok(halfway.ambient < clear.ambient && halfway.ambient > storm.ambient);
  assert.notEqual(halfway.fogColor, clear.fogColor);
  assert.notEqual(halfway.skyTop, clear.skyTop);
  assert.equal(halfway.weather, 'storm');
});

test('distant lightning is deterministic, brief, and limited to tropical storms', () => {
  const options = { seed: 7, initialDelay: 1, minInterval: 2, maxInterval: 2 };
  const first = createLightningController(options);
  const second = createLightningController(options);
  assert.equal(first.advance(0.5, 'squall'), 0);
  assert.equal(first.advance(1, 'storm'), 0);
  assert.equal(second.advance(0.5, 'squall'), 0);
  assert.equal(second.advance(1, 'storm'), 0);
  const samplesA = Array.from({ length: 14 }, () => first.advance(0.04, 'storm'));
  const samplesB = Array.from({ length: 14 }, () => second.advance(0.04, 'storm'));
  assert.deepEqual(samplesA, samplesB);
  assert.ok(samplesA.some((value) => value > 0.5), 'the flash has a bright readable peak');
  assert.equal(samplesA.at(-1), 0, 'the flash decays back to rest');
  assert.equal(first.advance(0.1, 'clear'), 0);
});
