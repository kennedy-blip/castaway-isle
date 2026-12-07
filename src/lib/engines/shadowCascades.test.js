import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createShadowCascades, installShadowCascadesOnObject, shadowBudgetForQuality } from './shadowCascades.js';
import { installStylizedShadingOnObject } from './stylizedShading.js';

test('cascade shadow texel budgets scale down with device quality', () => {
  assert.deepEqual(shadowBudgetForQuality('high'), { cascades: 3, mapSize: 1024, texels: 3 * 1024 * 1024 });
  assert.deepEqual(shadowBudgetForQuality('balanced'), { cascades: 3, mapSize: 768, texels: 3 * 768 * 768 });
  assert.deepEqual(shadowBudgetForQuality('eco'), { cascades: 3, mapSize: 512, texels: 3 * 512 * 512 });
});

test('runtime cascades track camera and sun, and resize their shadow maps with quality', (t) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(59, 16 / 9, 0.1, 1800);
  camera.position.set(3, 4, 10);
  camera.lookAt(0, 1, 0);
  const sun = new THREE.DirectionalLight(0xffd4a7, 2.1);
  sun.position.set(-110, 130, 150);
  scene.add(sun, sun.target);
  const shadows = createShadowCascades({ camera, scene, sun, quality: 'balanced' });
  t.after(() => shadows.dispose());

  assert.equal(scene.children.includes(sun), false, 'the single source sun is replaced by its CSM cascade lights');
  assert.equal(shadows.csm.lights.length, 3);
  assert.equal(shadows.budget.mapSize, 768);
  camera.position.set(12, 7, 19);
  camera.lookAt(1, 1, 2);
  sun.position.set(-30, 210, 85);
  sun.intensity = 1.4;
  shadows.update(sun);
  for (const light of shadows.csm.lights) {
    assert.equal(light.shadow.mapSize.x, 768);
    assert.equal(light.shadow.mapSize.y, 768);
    assert.ok(Number.isFinite(light.position.x) && Number.isFinite(light.target.position.z));
    assert.equal(light.intensity, 1.4);
  }

  assert.equal(shadows.setQuality('eco'), true);
  assert.equal(shadows.budget.mapSize, 512);
  assert.equal(shadows.csm.lights[0].shadow.mapSize.x, 512);
  assert.equal(shadows.setQuality('high'), true);
  assert.equal(shadows.budget.mapSize, 1024);
});

test('CSM support is installed idempotently on Standard/Physical materials only', (t) => {
  const root = new THREE.Group();
  const standard = new THREE.MeshStandardMaterial();
  const physical = new THREE.MeshPhysicalMaterial();
  const basic = new THREE.MeshBasicMaterial();
  root.add(
    new THREE.Mesh(new THREE.BoxGeometry(), standard),
    new THREE.Mesh(new THREE.SphereGeometry(), physical),
    new THREE.Mesh(new THREE.PlaneGeometry(), basic)
  );
  t.after(() => {
    for (const material of [standard, physical, basic]) material.dispose();
    root.traverse((object) => object.geometry?.dispose());
  });

  const configured = [];
  const calls = [];
  let existingShaderVariant = 'v1';
  standard.onBeforeCompile = () => calls.push('existing grass/waterfall hook');
  standard.customProgramCacheKey = () => `existing-custom-shader-${existingShaderVariant}`;
  const csm = {
    setupMaterial: (material) => {
      configured.push(material);
      material.onBeforeCompile = () => calls.push('CSM uniforms');
    }
  };
  assert.equal(installShadowCascadesOnObject(csm, root), 2);
  assert.equal(installShadowCascadesOnObject(csm, root), 0);
  assert.deepEqual(configured, [standard, physical]);
  assert.equal(standard.userData.castawayCsmShadows, 1);
  assert.equal(physical.userData.castawayCsmShadows, 1);
  assert.equal(basic.userData.castawayCsmShadows, undefined);
  standard.onBeforeCompile({}, {});
  assert.deepEqual(calls, ['existing grass/waterfall hook', 'CSM uniforms'], 'CSM wraps rather than removes existing material shader hooks');
  assert.equal(standard.customProgramCacheKey(), 'existing-custom-shader-v1|castaway-csm-v1');
  existingShaderVariant = 'v2';
  assert.equal(standard.customProgramCacheKey(), 'existing-custom-shader-v2|castaway-csm-v1', 'the wrapped key still reflects dynamic shader variants');
});

test('late-added materials combine cascade fade uniforms with stylized shading hooks', (t) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1800);
  camera.position.set(0, 4, 12);
  camera.lookAt(0, 1, 0);
  const sun = new THREE.DirectionalLight(0xffd4a7, 2);
  scene.add(sun, sun.target);
  const shadows = createShadowCascades({ camera, scene, sun, quality: 'balanced' });
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, material));
  scene.add(root);
  t.after(() => {
    shadows.dispose();
    geometry.dispose();
    material.dispose();
  });

  assert.equal(installShadowCascadesOnObject(shadows.csm, root), 1);
  installStylizedShadingOnObject(root);
  shadows.updateFrustums();
  assert.equal(material.defines.CSM_FADE, '', 'late materials inherit the live cascade fade define');

  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <fog_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n#include <fog_fragment>\n}'
  };
  material.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.CSM_cascades.value.length, 3);
  assert.ok(shader.uniforms.uCastawayHighlight);
  assert.match(shader.vertexShader, /vCastawayWorldY/);
  assert.match(shader.fragmentShader, /castawayBand/);
  assert.match(material.customProgramCacheKey(), /castaway-csm-v1/);
  assert.match(material.customProgramCacheKey(), /castaway-stylized-v1/);
});
