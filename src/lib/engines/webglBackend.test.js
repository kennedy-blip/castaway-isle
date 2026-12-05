import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { configureWebGLRenderer } from './webglBackend.js';

test('WebGL backend setup is isolated and retains the existing renderer color, shadow, and telemetry settings', () => {
  const calls = [];
  const renderer = {
    shadowMap: {},
    info: {},
    setPixelRatio(value) { calls.push(value); }
  };
  assert.equal(configureWebGLRenderer(renderer, { pixelRatio: 1.4 }), renderer);
  assert.deepEqual(calls, [1.4]);
  assert.equal(renderer.outputColorSpace, THREE.SRGBColorSpace);
  assert.equal(renderer.toneMapping, THREE.ACESFilmicToneMapping);
  assert.equal(renderer.toneMappingExposure, 1.12);
  assert.equal(renderer.shadowMap.enabled, true);
  assert.equal(renderer.shadowMap.type, THREE.PCFSoftShadowMap);
  assert.equal(renderer.info.autoReset, false);
});
