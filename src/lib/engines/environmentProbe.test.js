import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildEnvironmentPixels, createDynamicEnvironmentProbe, environmentRefreshSecondsForQuality } from './environmentProbe.js';

test('PMREM update cadence is tiered for high, balanced, and eco devices', () => {
  assert.equal(environmentRefreshSecondsForQuality('high'), 24);
  assert.equal(environmentRefreshSecondsForQuality('balanced'), 48);
  assert.equal(environmentRefreshSecondsForQuality('eco'), 120);
});

test('unsupported PMREM initialization falls back without interrupting world startup', () => {
  const scene = new THREE.Scene();
  const initialEnvironment = new THREE.Texture();
  scene.environment = initialEnvironment;
  scene.environmentIntensity = 0.42;
  let reportedError = null;
  const probe = createDynamicEnvironmentProbe(null, scene, { onError: (error) => { reportedError = error; } });

  assert.ok(reportedError instanceof Error);
  assert.equal(probe.error, reportedError);
  assert.equal(probe.update({ weather: 'clear', phase: 'day' }), false);
  assert.equal(scene.environment, initialEnvironment, 'the fallback keeps the prior environment');
  assert.equal(scene.environmentIntensity, 0.42);
  probe.dispose();
  initialEnvironment.dispose();
});

test('procedural environment source is deterministic, color-managed RGBA and responds to sky state', () => {
  const lighting = {
    skyTop: '#397c8d', skyMiddle: '#83b4b7', skyHorizon: '#9cc5c5', fogColor: '#a8c9c9',
    sunColor: '#fff2d5', daylight: 0.8, sunDirection: { x: 0.25, y: 0.92, z: -0.3 }
  };
  const first = buildEnvironmentPixels(lighting, 32, 16);
  const again = buildEnvironmentPixels(lighting, 32, 16);
  const night = buildEnvironmentPixels({ ...lighting, daylight: 0, sunDirection: { x: 0.25, y: -0.92, z: -0.3 } }, 32, 16);

  assert.equal(first.length, 32 * 16 * 4);
  assert.deepEqual(first, again);
  assert.ok(first.some((channel, index) => index % 4 !== 3 && channel !== night[index]), 'the environment changes between daylight and night');
  for (let index = 3; index < first.length; index += 4) assert.equal(first[index], 255, 'environment pixels are opaque');
  assert.ok(first.some((channel, index) => index % 4 === 0 && channel > 0), 'the sky palette is encoded into the environment');
});
