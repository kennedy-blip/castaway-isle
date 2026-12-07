import * as THREE from 'three';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';

export const PALM_TRUNK_HEIGHT = 8.6;
export const PALM_HEIGHT_RANGE = Object.freeze([6, 9]);
export const PALM_FROND_COUNTS = Object.freeze({
  full: Object.freeze({ upper: 5, lower: 6 }),
  eco: Object.freeze({ upper: 3, lower: 4 })
});
export const PALM_FROND_WIND_UNIFORM = 'uPalmFrondTime';
const UP = new THREE.Vector3(0, 1, 0);

function colorRampColor(t) {
  const ramp = PALETTE.foliage;
  const index = Math.min(ramp.length - 1, Math.floor(THREE.MathUtils.clamp(t, 0, 0.9999) * ramp.length));
  return new THREE.Color(ramp[index]);
}

export function createPalmTrunkGeometry() {
  const rings = 12;
  const sides = 8;
  const positions = [];
  const colors = [];
  const indices = [];
  const bark = new THREE.Color(PALETTE.rock);
  const barkBand = new THREE.Color('#49382c');
  const darkCrevice = new THREE.Color('#33271f');
  const color = new THREE.Color();

  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    const flare = 0.18 * Math.exp(-t * 15);
    const radius = THREE.MathUtils.lerp(0.5, 0.19, t) + flare;
    const bendX = 0.1 * Math.sin(2 * Math.PI * t) + 0.025 * Math.sin(4 * Math.PI * t);
    const bendZ = 0.035 * Math.sin(2 * Math.PI * t);
    const band = ring === 0 || ring % 3 === 0 || (ring === 1 && t < 0.17);
    for (let side = 0; side < sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      positions.push(bendX + Math.cos(angle) * radius, PALM_TRUNK_HEIGHT * t, bendZ + Math.sin(angle) * radius);
      if (side === 0 || side === 4) color.copy(darkCrevice);
      else color.copy(band ? barkBand : bark);
      if (t < 0.16) color.lerp(darkCrevice, (0.16 - t) * 0.42);
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let ring = 0; ring < rings; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const a = ring * sides + side;
      const b = ring * sides + (side + 1) % sides;
      const c = (ring + 1) * sides + side;
      const d = (ring + 1) * sides + (side + 1) % sides;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData = { height: PALM_TRUNK_HEIGHT, radialSegments: sides, rings, flare: true, sBend: true };
  return geometry;
}

function addFrondTriangle(positions, colors, tips, indices, vertices, colorT) {
  const first = positions.length / 3;
  const rampColor = colorT.map(colorRampColor);
  vertices.forEach(([x, y, z], index) => {
    positions.push(x, y, z);
    colors.push(rampColor[index].r, rampColor[index].g, rampColor[index].b);
    tips.push(colorT[index]);
  });
  indices.push(first, first + 1, first + 2);
}

export function createPalmFrondGeometry(kind = 'lower') {
  const upper = kind === 'upper';
  const segments = 6;
  const length = upper ? 3.65 : 5.3;
  const baseWidth = upper ? 0.42 : 0.56;
  const positions = [];
  const colors = [];
  const tips = [];
  const indices = [];
  const center = (t) => upper
    ? { y: 0.72 * Math.sin(Math.PI * t * 0.74) - 0.12 * t * t, z: length * t }
    : { y: 0.12 * Math.sin(Math.PI * t * 0.62) - 1.18 * t * t, z: length * t };

  // Six tapered rachis sections give the frond a clean, readable silhouette.
  for (let segment = 0; segment < segments; segment += 1) {
    const t0 = segment / segments;
    const t1 = (segment + 1) / segments;
    const point0 = center(t0);
    const point1 = center(t1);
    const width0 = 0.045 * (1 - t0 * 0.72);
    const width1 = 0.045 * (1 - t1 * 0.72);
    const c0 = [
      [-width0, point0.y, point0.z],
      [width0, point0.y, point0.z],
      [-width1, point1.y, point1.z]
    ];
    addFrondTriangle(positions, colors, tips, indices, c0, [t0, t0, t1]);
    const c1 = [
      [width0, point0.y, point0.z],
      [width1, point1.y, point1.z],
      [-width1, point1.y, point1.z]
    ];
    addFrondTriangle(positions, colors, tips, indices, c1, [t0, t1, t1]);
  }

  // Six paired leaflets per side taper toward the tip and follow the curved rachis.
  for (let segment = 0; segment < segments; segment += 1) {
    const t = (segment + 0.48) / segments;
    const point = center(t);
    const taper = 1 - t * 0.62;
    const leafletLength = baseWidth * (0.4 + Math.sin(Math.PI * t) * 0.7) * taper;
    const forward = length * (0.055 + t * 0.09);
    const lift = upper ? 0.045 : -0.035;
    for (const side of [-1, 1]) {
      const root = [side * 0.028, point.y, point.z];
      const shoulder = [side * leafletLength * 0.58, point.y + lift, point.z + forward * 0.46];
      const tip = [side * leafletLength, point.y + lift * 1.55, point.z + forward];
      addFrondTriangle(positions, colors, tips, indices, [root, shoulder, tip], [t, t, Math.min(1, t + 0.18)]);
      const underside = [side * leafletLength * 0.45, point.y - lift * 0.25, point.z + forward * 0.36];
      addFrondTriangle(positions, colors, tips, indices, [root, tip, underside], [t, Math.min(1, t + 0.18), t]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aFrondTip', new THREE.Float32BufferAttribute(tips, 1));
  geometry.setAttribute('aPalmPhase', new THREE.InstancedBufferAttribute(new Float32Array(0), 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData = { kind: upper ? 'upper' : 'lower', segments, length, tapered: true, curved: true };
  return geometry;
}

export function createPalmFrondMaterial() {
  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.9,
    side: THREE.DoubleSide,
    vertexColors: true
  });
  const timeUniform = { value: 0 };
  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey;
  material.onBeforeCompile = function onBeforeCompilePalmFrond(shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.uniforms[PALM_FROND_WIND_UNIFORM] = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float ${PALM_FROND_WIND_UNIFORM};\nattribute float aFrondTip;\nattribute float aPalmPhase;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n  float palmTipWeight = clamp(aFrondTip, 0.0, 1.0);\n  float palmWindPhase = ${PALM_FROND_WIND_UNIFORM} * 0.9 + aPalmPhase;\n  transformed.x += sin(palmWindPhase) * 0.08 * palmTipWeight;\n  transformed.y += cos(palmWindPhase * 0.83) * 0.018 * palmTipWeight;\n#endif`);
    material.userData.palmWindShader = shader;
  };
  material.customProgramCacheKey = function customPalmFrondCacheKey() {
    return `${previousCacheKey.call(this)}|castaway-palm-tip-wind-v1`;
  };
  material.userData.palmWindTime = timeUniform;
  material.needsUpdate = true;
  return material;
}

export function setPalmFrondWind(material, elapsed) {
  if (!material?.userData?.palmWindTime) return false;
  material.userData.palmWindTime.value = Number(elapsed) || 0;
  return true;
}

export function createPalmCoconutGeometry() {
  const geometry = new THREE.SphereGeometry(0.34, 10, 8);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const upperColor = new THREE.Color(PALETTE.coconut);
  const undersideColor = new THREE.Color(PALETTE.coconutUnderside);
  const color = new THREE.Color();
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index) / 0.34;
    color.copy(upperColor).lerp(undersideColor, THREE.MathUtils.smoothstep(-y, 0.05, 0.85));
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData = { radius: 0.34, resource: 'coconut', upperColor: PALETTE.coconut, undersideColor: PALETTE.coconutUnderside };
  return geometry;
}

function setPalmTrunkMatrix(mesh, index, tree, dummy) {
  dummy.position.set(tree.x, tree.y, tree.z);
  dummy.rotation.set(0, tree.yaw, -(tree.lean || 0));
  dummy.scale.set(tree.scale, (tree.height || PALM_TRUNK_HEIGHT) / PALM_TRUNK_HEIGHT, tree.scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

function setFrondMatrix(mesh, index, tree, frondIndex, count, dummy, upper) {
  const direction = (tree.yaw || 0) + frondIndex / count * Math.PI * 2;
  dummy.position.set(tree.x, tree.y + (tree.height || PALM_TRUNK_HEIGHT) * 0.89, tree.z);
  dummy.rotation.set((tree.lean || 0) * (upper ? 0.3 : 0.45), Math.PI / 2 - direction, (tree.lean || 0) * 0.18);
  dummy.scale.setScalar(tree.scale || 1);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

export function palmFrondCountsForQuality(quality = 'balanced') {
  const fronds = quality === 'eco' ? PALM_FROND_COUNTS.eco : PALM_FROND_COUNTS.full;
  return { upper: fronds.upper, lower: fronds.lower, total: fronds.upper + fronds.lower };
}

function setInstancePhase(mesh, index, value) {
  const phases = mesh.geometry.getAttribute('aPalmPhase');
  phases.array[index] = value;
}

export function setPalmVisualQuality(visuals, quality = 'balanced') {
  if (!visuals) return false;
  const counts = palmFrondCountsForQuality(quality);
  if (visuals.quality === quality && visuals.upperFronds.count === visuals.palms.length * counts.upper) return false;

  const upperDummy = visuals.upperDummy;
  const lowerDummy = visuals.lowerDummy;
  let upperIndex = 0;
  let lowerIndex = 0;
  visuals.palms.forEach((tree) => {
    for (let frond = 0; frond < counts.upper; frond += 1) {
      setFrondMatrix(visuals.upperFronds, upperIndex, tree, frond, counts.upper, upperDummy, true);
      setInstancePhase(visuals.upperFronds, upperIndex, (tree.phase || 0) + frond * 0.47);
      upperIndex += 1;
    }
    for (let frond = 0; frond < counts.lower; frond += 1) {
      setFrondMatrix(visuals.lowerFronds, lowerIndex, tree, frond, counts.lower, lowerDummy, false);
      setInstancePhase(visuals.lowerFronds, lowerIndex, (tree.phase || 0) + frond * 0.53 + 0.31);
      lowerIndex += 1;
    }
  });
  visuals.upperFronds.count = upperIndex;
  visuals.lowerFronds.count = lowerIndex;
  visuals.upperFronds.geometry.getAttribute('aPalmPhase').needsUpdate = true;
  visuals.lowerFronds.geometry.getAttribute('aPalmPhase').needsUpdate = true;
  visuals.upperFronds.instanceMatrix.needsUpdate = true;
  visuals.lowerFronds.instanceMatrix.needsUpdate = true;
  visuals.upperFronds.computeBoundingSphere();
  visuals.lowerFronds.computeBoundingSphere();
  visuals.quality = quality;
  return true;
}

export function createPalmVisuals(scene, palms = [], { quality = 'balanced' } = {}) {
  const trunkGeometry = createPalmTrunkGeometry();
  const trunks = new THREE.InstancedMesh(
    trunkGeometry,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, vertexColors: true, flatShading: true }),
    palms.length
  );
  const upperGeometry = createPalmFrondGeometry('upper');
  const lowerGeometry = createPalmFrondGeometry('lower');
  const upperFronds = new THREE.InstancedMesh(upperGeometry, createPalmFrondMaterial(), palms.length * PALM_FROND_COUNTS.full.upper);
  const lowerFronds = new THREE.InstancedMesh(lowerGeometry, createPalmFrondMaterial(), palms.length * PALM_FROND_COUNTS.full.lower);
  upperFronds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lowerFronds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  upperGeometry.setAttribute('aPalmPhase', new THREE.InstancedBufferAttribute(new Float32Array(palms.length * PALM_FROND_COUNTS.full.upper), 1).setUsage(THREE.DynamicDrawUsage));
  lowerGeometry.setAttribute('aPalmPhase', new THREE.InstancedBufferAttribute(new Float32Array(palms.length * PALM_FROND_COUNTS.full.lower), 1).setUsage(THREE.DynamicDrawUsage));

  const coconutCounts = palms.map((tree, index) => {
    const value = Math.abs(Math.sin((tree.phase || 0) + index * 1.73));
    return 4 + Math.floor(value * 3);
  });
  const coconutCount = coconutCounts.reduce((total, count) => total + count, 0);
  const coconuts = new THREE.InstancedMesh(
    createPalmCoconutGeometry(),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, vertexColors: true }),
    coconutCount
  );
  trunks.name = 'instanced palm trunks';
  upperFronds.name = 'instanced upright palm fronds';
  lowerFronds.name = 'instanced drooping palm fronds';
  coconuts.name = 'instanced crown-base coconuts';
  for (const mesh of [trunks, upperFronds, lowerFronds, coconuts]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  const trunkDummy = new THREE.Object3D();
  const coconutDummy = new THREE.Object3D();
  let coconutIndex = 0;
  palms.forEach((tree, treeIndex) => {
    setPalmTrunkMatrix(trunks, treeIndex, tree, trunkDummy);
    const count = coconutCounts[treeIndex];
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + (tree.phase || 0);
      const radius = 0.24 * (tree.scale || 1);
      coconutDummy.position.set(
        tree.x + Math.cos(angle) * radius,
        tree.y + (tree.height || PALM_TRUNK_HEIGHT) * 0.86 + Math.sin(index * 1.7) * 0.08,
        tree.z + Math.sin(angle) * radius
      );
      coconutDummy.rotation.set(0.18 + index * 0.04, angle, 0.28 * Math.cos(angle));
      coconutDummy.scale.setScalar(0.82 + ((index + treeIndex) % 3) * 0.08);
      coconutDummy.updateMatrix();
      coconuts.setMatrixAt(coconutIndex, coconutDummy.matrix);
      coconutIndex += 1;
    }
  });
  trunks.computeBoundingSphere();
  coconuts.computeBoundingSphere();
  trunks.instanceMatrix.needsUpdate = true;
  coconuts.instanceMatrix.needsUpdate = true;

  scene.add(trunks, upperFronds, lowerFronds, coconuts);
  const visuals = {
    palms,
    trunks,
    upperFronds,
    lowerFronds,
    coconuts,
    quality: null,
    upperDummy: new THREE.Object3D(),
    lowerDummy: new THREE.Object3D()
  };
  setPalmVisualQuality(visuals, quality);
  return visuals;
}

export function updatePalmVisuals(visuals, elapsed) {
  if (!visuals) return;
  setPalmFrondWind(visuals.upperFronds.material, elapsed);
  setPalmFrondWind(visuals.lowerFronds.material, elapsed);
}
