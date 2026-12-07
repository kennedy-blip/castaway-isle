import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bloomLevelsForQuality, createPostProcessor, createQualityGovernor, multisampleSamplesForQuality, postEffectScaleForQuality, renderScaleForQuality } from './postfx.js';

function makeRendererStub({ throwOnBloom = false, worldScene, maxSamples = 0 } = {}) {
  const calls = [];
  let currentTarget = null;
  return {
    calls,
    capabilities: { maxSamples },
    setRenderTarget(target) { currentTarget = target; },
    clear() {},
    render(scene, camera) {
      const call = { scene, camera, target: currentTarget, background: scene.background, layerMask: camera.layers.mask };
      calls.push(call);
      if (throwOnBloom && call.scene === worldScene && call.layerMask === 1 << 1) throw new Error('bloom pass failed');
    }
  };
}

function makeWorldCamera() {
  const camera = new THREE.PerspectiveCamera();
  camera.layers.enable(3);
  return camera;
}

test('render quality tiers scale the world and gate expensive post effects', () => {
  assert.equal(renderScaleForQuality('high'), 1);
  assert.equal(renderScaleForQuality('balanced'), 0.85);
  assert.equal(renderScaleForQuality('eco'), 0.68);
  assert.equal(postEffectScaleForQuality('high'), 1);
  assert.equal(postEffectScaleForQuality('balanced'), 0.82);
  assert.equal(postEffectScaleForQuality('eco'), 0);
  assert.equal(bloomLevelsForQuality('high'), 3);
  assert.equal(bloomLevelsForQuality('balanced'), 2);
  assert.equal(bloomLevelsForQuality('eco'), 0);
  assert.equal(multisampleSamplesForQuality('high', 8), 4);
  assert.equal(multisampleSamplesForQuality('balanced', 8), 2);
  assert.equal(multisampleSamplesForQuality('eco', 8), 0);
  assert.equal(multisampleSamplesForQuality('high', 1), 1, 'MSAA is capped to the device limit');
});

test('post target MSAA and the bloom budget follow high, balanced, and eco tiers', () => {
  const renderer = makeRendererStub({ maxSamples: 4 });
  const postFx = createPostProcessor(renderer, { quality: 'balanced' });
  postFx.setSize(400, 200, 1);
  assert.deepEqual(postFx.quality, { quality: 'balanced', samples: 2, bloomLevels: 2 });
  assert.deepEqual(postFx.setQuality('high'), { quality: 'high', samples: 4, bloomLevels: 3 });
  assert.deepEqual(postFx.bloomTargetSizes, {
    scene: { width: 200, height: 100 },
    pyramid: [{ width: 100, height: 50 }, { width: 50, height: 25 }, { width: 25, height: 13 }]
  });
  assert.deepEqual(postFx.setQuality('eco'), { quality: 'eco', samples: 0, bloomLevels: 0 });
  assert.deepEqual(postFx.bloomTargetSizes, {
    scene: { width: 1, height: 1 },
    pyramid: [{ width: 1, height: 1 }, { width: 1, height: 1 }, { width: 1, height: 1 }]
  }, 'eco releases full-size bloom targets and keeps only 1×1 placeholders');
  assert.deepEqual(postFx.setQuality('balanced'), { quality: 'balanced', samples: 2, bloomLevels: 2 });
  assert.deepEqual(postFx.bloomTargetSizes.pyramid[2], { width: 1, height: 1 }, 'balanced leaves the unused sixteenth-resolution target minimal');
  postFx.dispose();
});

test('balanced post-processing draws a selective multiscale bloom pyramid and restores scene state', () => {
  const worldScene = new THREE.Scene();
  const renderer = makeRendererStub({ worldScene });
  const postFx = createPostProcessor(renderer, { bloomLayer: 1 });
  const camera = makeWorldCamera();
  const initialMask = camera.layers.mask;
  const initialBackground = new THREE.Color('#9dc6c5');
  worldScene.background = initialBackground;

  postFx.setSize(320, 180, 0.5);
  assert.deepEqual(postFx.size, { width: 320, height: 180, pixelWidth: 160, pixelHeight: 90 });
  postFx.render(worldScene, camera, { bloomStrength: 0.2, outlineStrength: 0.18 }, 'obsidian', 'balanced');

  assert.equal(renderer.calls.length, 5, 'world, selective bloom, two downsample levels, and fullscreen passes run');
  assert.equal(renderer.calls[0].target.width, 160);
  assert.equal(renderer.calls[1].target.width, 80);
  assert.equal(renderer.calls[1].layerMask, 1 << 1);
  assert.notEqual(renderer.calls[1].background, initialBackground);
  assert.equal(renderer.calls[2].target.width, 40);
  assert.equal(renderer.calls[3].target.width, 20);
  assert.equal(camera.layers.mask, initialMask);
  assert.equal(worldScene.background, initialBackground);
  assert.notEqual(renderer.calls[4].scene, worldScene);
  postFx.dispose();
});

test('motion blur is directional, capped, and disabled when the supplied strength is zero', () => {
  const worldScene = new THREE.Scene();
  const renderer = makeRendererStub({ worldScene });
  const postFx = createPostProcessor(renderer);
  const camera = makeWorldCamera();
  postFx.render(worldScene, camera, {}, 'obsidian', 'eco', { strength: 1, vector: { x: 0.07, y: -0.02 } });
  assert.deepEqual(postFx.motion, { strength: 0.85, vector: { x: 0.05, y: -0.02 } });
  postFx.render(worldScene, camera, {}, 'obsidian', 'eco', { strength: 0, vector: { x: 0.03, y: 0.01 } });
  assert.equal(postFx.motion.strength, 0, 'the user can turn the blur effect fully off');
  assert.deepEqual(postFx.motion.vector, { x: 0.03, y: 0.01 });
  postFx.dispose();
});

test('eco post-processing skips the bloom scene render and its depth-outline sampling tier', () => {
  const worldScene = new THREE.Scene();
  const renderer = makeRendererStub({ worldScene });
  const postFx = createPostProcessor(renderer);
  const camera = makeWorldCamera();
  const initialMask = camera.layers.mask;
  worldScene.background = new THREE.Color('#9dc6c5');
  postFx.render(worldScene, camera, { bloomStrength: 0.2, outlineStrength: 0.18 }, 'obsidian', 'eco');

  assert.equal(renderer.calls.length, 2, 'only the world render and fullscreen color-grade pass run');
  assert.equal(renderer.calls[0].scene, worldScene);
  assert.equal(camera.layers.mask, initialMask);
  postFx.dispose();
});

test('bloom render failures still restore the scene background, camera layers, and default render target', () => {
  const worldScene = new THREE.Scene();
  const renderer = makeRendererStub({ throwOnBloom: true, worldScene });
  const postFx = createPostProcessor(renderer);
  const camera = makeWorldCamera();
  const initialMask = camera.layers.mask;
  const initialBackground = new THREE.Color('#9dc6c5');
  worldScene.background = initialBackground;
  assert.throws(() => postFx.render(worldScene, camera, { bloomStrength: 0.2 }, 'obsidian', 'high'), /bloom pass failed/);
  assert.equal(worldScene.background, initialBackground);
  assert.equal(camera.layers.mask, initialMask);
  assert.equal(renderer.calls.length, 2);
  postFx.dispose();
});

test('quality governor downgrades after sustained heat and recovers only after a longer headroom window', () => {
  const changes = [];
  const governor = createQualityGovernor({ quality: 'balanced', onChange: (change) => changes.push(change) });
  assert.equal(governor.sample(20, 1), 'balanced');
  assert.equal(governor.sample(20, 1), 'eco');
  assert.equal(changes.length, 1);

  for (let second = 0; second < 20; second += 1) governor.sample(12, 1);
  assert.equal(governor.quality, 'eco');
  assert.equal(governor.sample(12, 1), 'balanced');
  for (let second = 0; second < 20; second += 1) governor.sample(12, 1);
  assert.equal(governor.quality, 'balanced');
  assert.equal(governor.sample(12, 1), 'high');
  assert.deepEqual(changes.map((change) => change.quality), ['eco', 'balanced', 'high']);
});

test('quality governor clamps elapsed samples so a delayed callback cannot trigger a long-session jump', () => {
  const governor = createQualityGovernor({ quality: 'high' });
  assert.equal(governor.sample(22, 60), 'balanced', 'at most one quality step is taken per sample');
  assert.equal(governor.sample(22, 0), 'balanced', 'zero elapsed time does not accumulate heat');
});
