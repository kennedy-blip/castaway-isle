import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cloneStylizedMaterial, installStylizedShading, installStylizedShadingOnObject, STYLIZED_RIM_COLOR } from './stylizedShading.js';

function makeStandardMaterial() {
  return {
    isMeshStandardMaterial: true,
    userData: {},
    needsUpdate: false,
    onBeforeCompile() {},
    customProgramCacheKey() { return 'standard'; }
  };
}

test('stylized shading adds light-banded rim light and height-aware fog to standard materials', () => {
  const material = makeStandardMaterial();
  let previousHookRuns = 0;
  material.onBeforeCompile = (shader) => {
    previousHookRuns += 1;
    shader.vertexShader = `#define PRESERVED_GRASS_HOOK\\n${shader.vertexShader}`;
  };
  assert.equal(installStylizedShading(material), true);
  assert.equal(material.needsUpdate, true);
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <fog_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n#include <fog_fragment>\n}'
  };
  material.onBeforeCompile(shader, {});

  assert.equal(previousHookRuns, 1);
  assert.match(shader.vertexShader, /PRESERVED_GRASS_HOOK/);
  assert.match(shader.vertexShader, /vCastawayWorldY/);
  assert.match(shader.vertexShader, /modelMatrix \* castawayWorldPosition/);
  assert.match(shader.fragmentShader, /castawayBand/);
  assert.match(shader.fragmentShader, /castawayRim/);
  assert.equal(STYLIZED_RIM_COLOR, '#ecbf0b');
  assert.match(shader.fragmentShader, /0\.8388, 0\.5210, 0\.00335/, 'gold rim color stays in the stylized shader hook');
  assert.match(shader.fragmentShader, /uniform float uCastawayHighlight/);
  assert.equal(shader.uniforms.uCastawayHighlight, material.userData.castawayHighlightUniform);
  assert.match(shader.fragmentShader, /castawayHeightFalloff/);
  assert.match(shader.fragmentShader, /#include <opaque_fragment>/);
  assert.doesNotMatch(shader.fragmentShader, /#include <fog_fragment>/);
  assert.equal(material.customProgramCacheKey(), 'standard|castaway-stylized-v1');
  assert.equal(installStylizedShading(material), false, 'the patch is idempotent');
});

test('cloned interactable materials keep the toon rim and receive an independent highlight uniform', () => {
  const source = new THREE.MeshStandardMaterial({ color: '#8a6042' });
  installStylizedShading(source);
  source.userData.castawayCsmShadows = 1;
  const clone = cloneStylizedMaterial(source);
  assert.ok(clone);
  assert.equal(clone.userData.castawayStylizedShading, 1);
  assert.equal(clone.userData.castawayCsmShadows, undefined, 'a cloned material can be registered with the active CSM instance');
  assert.notEqual(clone.userData.castawayHighlightUniform, source.userData.castawayHighlightUniform);

  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <fog_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n#include <fog_fragment>\n}'
  };
  clone.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.uCastawayHighlight, clone.userData.castawayHighlightUniform);
  assert.match(shader.fragmentShader, /uCastawayHighlight/);
  assert.equal(source.userData.castawayHighlightUniform.value, 0, 'the base material stays unhighlighted');
});

test('stylized shading installer only patches standard material types and traverses groups', () => {
  const standard = makeStandardMaterial();
  const basic = { isMeshBasicMaterial: true, userData: {}, needsUpdate: false };
  const root = {
    traverse(callback) {
      callback({ material: standard });
      callback({ material: [standard, basic] });
    }
  };
  assert.equal(installStylizedShading(basic), false);
  assert.equal(installStylizedShadingOnObject(root), 1);
  assert.equal(installStylizedShadingOnObject(null), 0);
});
