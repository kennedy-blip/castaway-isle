import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';
import {
  PALM_FROND_WIND_UNIFORM,
  PALM_HEIGHT_RANGE,
  PALM_TRUNK_HEIGHT,
  createPalmCoconutGeometry,
  createPalmFrondGeometry,
  createPalmTrunkGeometry,
  createPalmVisuals,
  palmFrondCountsForQuality,
  setPalmFrondWind,
  setPalmVisualQuality,
  updatePalmVisuals
} from './palmVisuals.js';

function disposeScene(scene) {
  for (const object of scene.children) {
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
      else child.material?.dispose();
    });
  }
}

test('palm trunk, fronds, and coconuts use the authored geometry and exact color ramps', (t) => {
  const trunk = createPalmTrunkGeometry();
  const upper = createPalmFrondGeometry('upper');
  const lower = createPalmFrondGeometry('lower');
  const coconut = createPalmCoconutGeometry();
  t.after(() => [trunk, upper, lower, coconut].forEach((geometry) => geometry.dispose()));

  assert.equal(trunk.userData.radialSegments, 8, 'the trunk keeps eight radial sides');
  assert.equal(trunk.userData.rings, 12);
  assert.equal(trunk.userData.height, PALM_TRUNK_HEIGHT);
  assert.equal(trunk.userData.flare, true);
  assert.equal(trunk.userData.sBend, true);
  assert.equal(trunk.attributes.color.count, trunk.attributes.position.count);
  assert.ok(PALM_HEIGHT_RANGE[0] < PALM_HEIGHT_RANGE[1]);
  const trunkPosition = trunk.attributes.position;
  const bottomRadius = Math.hypot(trunkPosition.getX(0), trunkPosition.getZ(0));
  const topVertex = trunk.userData.rings * trunk.userData.radialSegments;
  const topRadius = Math.hypot(trunkPosition.getX(topVertex), trunkPosition.getZ(topVertex));
  assert.ok(bottomRadius > topRadius, 'the trunk flares at its base and tapers toward the crown');

  assert.equal(upper.userData.segments, 6);
  assert.equal(lower.userData.segments, 6);
  assert.ok(upper.userData.length < lower.userData.length);
  assert.ok(upper.attributes.aFrondTip.array.includes(1));
  assert.ok(lower.attributes.aFrondTip.array.includes(1));
  assert.equal(upper.attributes.color.count, upper.attributes.position.count);
  assert.equal(lower.attributes.color.count, lower.attributes.position.count);

  assert.equal(coconut.userData.radius, 0.34);
  assert.equal(coconut.userData.upperColor, PALETTE.coconut);
  assert.equal(coconut.userData.undersideColor, PALETTE.coconutUnderside);
  const positions = coconut.attributes.position;
  const colors = coconut.attributes.color;
  const top = Array.from({ length: positions.count }, (_, index) => index).find((index) => positions.getY(index) > 0.33);
  const bottom = Array.from({ length: positions.count }, (_, index) => index).find((index) => positions.getY(index) < -0.33);
  assert.equal(new THREE.Color().setRGB(colors.getX(top), colors.getY(top), colors.getZ(top)).getHexString(), PALETTE.coconut.slice(1));
  assert.equal(new THREE.Color().setRGB(colors.getX(bottom), colors.getY(bottom), colors.getZ(bottom)).getHexString(), PALETTE.coconutUnderside.slice(1));
});

test('two shared palm frond batches use per-instance phases and Eco trims each crown to seven', (t) => {
  const scene = new THREE.Scene();
  t.after(() => disposeScene(scene));
  const palms = [
    { id: 'palm-a', species: 'palm', x: 2, y: 1, z: -3, yaw: 0.2, scale: 0.9, height: 6.3, lean: 0.06, phase: 0.18 },
    { id: 'palm-b', species: 'palm', x: -4, y: 2, z: 5, yaw: 2.1, scale: 1.1, height: 8.9, lean: -0.08, phase: 2.37 }
  ];
  const visuals = createPalmVisuals(scene, palms, { quality: 'balanced' });
  assert.equal(scene.children.length, 4, 'trunks, upper fronds, lower fronds, and coconuts share four instanced batches');
  assert.equal(visuals.upperFronds.count, palms.length * 5);
  assert.equal(visuals.lowerFronds.count, palms.length * 6);
  assert.ok(visuals.coconuts.count >= palms.length * 4 && visuals.coconuts.count <= palms.length * 6);
  assert.equal(palmFrondCountsForQuality('balanced').total, 11);

  const trunkMatrices = new Float32Array(visuals.trunks.instanceMatrix.array);
  const firstTrunkMatrix = new THREE.Matrix4();
  const firstTrunkScale = new THREE.Vector3();
  visuals.trunks.getMatrixAt(0, firstTrunkMatrix);
  firstTrunkMatrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), firstTrunkScale);
  assert.ok(Math.abs(firstTrunkScale.y - palms[0].height / PALM_TRUNK_HEIGHT) < 1e-6);
  updatePalmVisuals(visuals, 1.5);
  assert.deepEqual(visuals.trunks.instanceMatrix.array, trunkMatrices, 'trunks stay static while only frond tips animate');
  assert.equal(visuals.upperFronds.material.userData.palmWindTime.value, 1.5);
  assert.equal(setPalmFrondWind(visuals.lowerFronds.material, 2.25), true);
  assert.equal(visuals.lowerFronds.material.userData.palmWindTime.value, 2.25);
  const phases = visuals.upperFronds.geometry.getAttribute('aPalmPhase').array.slice(0, visuals.upperFronds.count);
  assert.ok(new Set(phases).size > 1, 'each frond carries a tree/leaf-specific phase');

  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader: 'void main() {}'
  };
  visuals.upperFronds.material.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms[PALM_FROND_WIND_UNIFORM], visuals.upperFronds.material.userData.palmWindTime);
  assert.match(shader.vertexShader, /aPalmPhase/);
  assert.match(shader.vertexShader, /0\.08/);
  assert.match(shader.vertexShader, /0\.9/);

  assert.equal(setPalmVisualQuality(visuals, 'eco'), true);
  assert.equal(palmFrondCountsForQuality('eco').total, 7);
  assert.equal(visuals.upperFronds.count, palms.length * 3);
  assert.equal(visuals.lowerFronds.count, palms.length * 4);
  assert.equal(scene.children.length, 4, 'quality changes preserve the palm draw-call count');
  assert.equal(setPalmVisualQuality(visuals, 'balanced'), true);
  assert.equal(visuals.upperFronds.count, palms.length * 5);
  assert.equal(visuals.lowerFronds.count, palms.length * 6);
});
