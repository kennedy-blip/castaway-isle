import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSettlerActors } from './settlerVisuals.js';
import { installShadowCascadesOnObject } from './shadowCascades.js';
import { installStylizedShading, installStylizedShadingOnObject } from './stylizedShading.js';

test('tinted settler material clones clear stale shader guards and accept fresh CSM/stylized hooks', (t) => {
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  const sourceMaterial = new THREE.MeshStandardMaterial({ color: '#b59a78' });
  installStylizedShading(sourceMaterial);
  sourceMaterial.userData.castawayCsmShadows = 1;
  const prototypeRig = new THREE.Group();
  const body = new THREE.Mesh(geometry, sourceMaterial);
  body.name = 'Barbarian_Body';
  prototypeRig.add(body);
  const settler = {
    id: 'test-settler', name: 'Test Settler', clanId: 'tideglass',
    x: 1, y: 0, z: 2, heading: 0,
    wearsHat: false, wearsCape: false, elder: false,
    bodyTint: '#b7d1c5', legTint: '#83938a', capeTint: '#64b8aa', hatTint: '#cbb780'
  };
  const actors = createSettlerActors(scene, prototypeRig, [], [settler]);
  const tintedMaterial = actors[0].rig.getObjectByName('Barbarian_Body').material;
  t.after(() => {
    for (const actor of actors) actor.animator.dispose();
    const materials = new Set([sourceMaterial]);
    scene.traverse((object) => {
      for (const material of (Array.isArray(object.material) ? object.material : [object.material])) if (material) materials.add(material);
    });
    for (const material of materials) material.dispose();
    geometry.dispose();
  });

  assert.notEqual(tintedMaterial, sourceMaterial);
  assert.equal(tintedMaterial.userData.castawayCsmShadows, undefined);
  assert.equal(tintedMaterial.userData.castawayStylizedShading, undefined);
  assert.equal(tintedMaterial.userData.castawayHighlightUniform, undefined);

  let csmSetupCount = 0;
  const csm = {
    setupMaterial(material) {
      csmSetupCount += 1;
      material.onBeforeCompile = (shader) => { shader.uniforms.CSM_cascades = { value: [] }; };
    }
  };
  assert.equal(installShadowCascadesOnObject(csm, actors[0].group), 1);
  assert.equal(installStylizedShadingOnObject(actors[0].group), 1);
  assert.equal(installShadowCascadesOnObject(csm, actors[0].group), 0, 'reinstallation remains idempotent');
  assert.equal(csmSetupCount, 1);

  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <fog_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n#include <fog_fragment>\n}'
  };
  tintedMaterial.onBeforeCompile(shader, {});
  assert.ok(shader.uniforms.CSM_cascades);
  assert.ok(shader.uniforms.uCastawayHighlight);
  assert.match(shader.fragmentShader, /castawayBand/);
});
