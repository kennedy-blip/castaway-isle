import * as THREE from 'three';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';
import { SEASONAL_TREE_SPECIES, forestSeasonForDay, treeCanopyProfile } from './forestEcology.js';

const UP = new THREE.Vector3(0, 1, 0);
const TEMP_OBJECT = new THREE.Object3D();
const TRUNK_BAND = '#49382c';
const TRUNK_CREVICES = '#33271f';
const TRUNK_HEIGHTS = Object.freeze({ miombo: 7.2, acacia: 7.8, 'wild-fig': 7.6, baobab: 5.8 });
const CANOPY_CENTERS = Object.freeze({ miombo: 6.15, acacia: 6.7, 'wild-fig': 6.55, baobab: 5.55 });
export const FOREST_CANOPY_LAYER_COUNTS = Object.freeze({ miombo: 3, acacia: 2, 'wild-fig': 3, baobab: 3 });

function transformGeometry(source, { position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const geometry = source.clone();
  TEMP_OBJECT.position.set(...position);
  TEMP_OBJECT.rotation.set(...rotation);
  TEMP_OBJECT.scale.set(...scale);
  TEMP_OBJECT.updateMatrix();
  geometry.applyMatrix4(TEMP_OBJECT.matrix);
  return geometry;
}

function combineGeometries(geometries) {
  const positions = [];
  const normals = [];
  const colors = [];
  const canopyLayers = [];
  const tealTint = [];
  const indices = [];
  let offset = 0;
  let hasColors = false;
  let hasCanopyMetadata = false;
  for (const source of geometries) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const color = geometry.getAttribute('color');
    const layer = geometry.getAttribute('aCanopyLayer');
    const teal = geometry.getAttribute('aCanopyTeal');
    hasColors ||= Boolean(color);
    hasCanopyMetadata ||= Boolean(layer && teal);
    for (let index = 0; index < position.count; index += 1) {
      positions.push(position.getX(index), position.getY(index), position.getZ(index));
      normals.push(normal ? normal.getX(index) : 0, normal ? normal.getY(index) : 1, normal ? normal.getZ(index) : 0);
      if (color) colors.push(color.getX(index), color.getY(index), color.getZ(index));
      else colors.push(1, 1, 1);
      if (layer && teal) {
        canopyLayers.push(layer.getX(index));
        tealTint.push(teal.getX(index));
      } else {
        canopyLayers.push(0);
        tealTint.push(0);
      }
      indices.push(offset++);
    }
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (hasColors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (hasCanopyMetadata) {
    geometry.setAttribute('aCanopyLayer', new THREE.Float32BufferAttribute(canopyLayers, 1));
    geometry.setAttribute('aCanopyTeal', new THREE.Float32BufferAttribute(tealTint, 1));
  }
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createForestTrunkGeometry(species) {
  const height = TRUNK_HEIGHTS[species] || 7.2;
  const sides = species === 'baobab' ? 10 : 8;
  const rings = 12;
  const baseRadius = species === 'baobab' ? 0.98 : species === 'wild-fig' ? 0.52 : species === 'acacia' ? 0.42 : 0.47;
  const topRadius = species === 'baobab' ? 0.52 : species === 'wild-fig' ? 0.24 : 0.13;
  const bark = new THREE.Color(PALETTE.rock);
  const band = new THREE.Color(TRUNK_BAND);
  const crevice = new THREE.Color(TRUNK_CREVICES);
  const positions = [];
  const colors = [];
  const indices = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    const flare = baseRadius * 0.28 * Math.exp(-t * 14);
    const radius = THREE.MathUtils.lerp(baseRadius * 0.78, topRadius, t) + flare;
    const bendX = 0.035 * Math.sin(Math.PI * t);
    const bendZ = 0.024 * Math.sin(2 * Math.PI * t);
    for (let side = 0; side < sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      positions.push(bendX + Math.cos(angle) * radius, height * t, bendZ + Math.sin(angle) * radius);
      const ringColor = ring === 0 || ring % 3 === 0 ? band : bark;
      const color = side === 0 || side === Math.floor(sides / 2) ? crevice.clone() : ringColor.clone();
      if (t < 0.14) color.lerp(crevice, (0.14 - t) * 0.36);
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
  geometry.userData = { species, height, rings, radialSegments: sides, flaredBase: true, ringBands: true, darkCrevices: true };
  return geometry;
}

function branchSegments(species) {
  const upper = species === 'baobab' ? 5.35 : species === 'acacia' ? 6.3 : species === 'wild-fig' ? 6.2 : 5.8;
  const count = species === 'baobab' ? 5 : 7;
  const reach = species === 'acacia' ? 2.0 : species === 'wild-fig' ? 1.82 : species === 'baobab' ? 1.45 : 1.58;
  return Array.from({ length: count }, (_, index) => {
    const angle = index / count * Math.PI * 2 + (species === 'acacia' ? 0.18 : 0);
    const baseY = upper * (0.48 + (index % 3) * 0.055);
    const start = new THREE.Vector3(Math.cos(angle) * 0.12, baseY, Math.sin(angle) * 0.12);
    const end = new THREE.Vector3(Math.cos(angle) * reach, baseY + (species === 'acacia' ? 0.34 : 0.62) + (index % 2) * 0.14, Math.sin(angle) * reach);
    const direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(0.045, species === 'baobab' ? 0.19 : 0.12, direction.length(), 6, 1);
    const transform = new THREE.Object3D();
    transform.position.copy(start).add(end).multiplyScalar(0.5);
    transform.quaternion.setFromUnitVectors(UP, direction.normalize());
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    return geometry;
  });
}

function canopyClusters(species) {
  if (species === 'acacia') return [
    { p: [0, 0.02, 0], s: [1.03, 0.34, 0.95] },
    { p: [0.64, -0.03, 0.06], s: [0.65, 0.34, 0.62] },
    { p: [-0.67, 0.01, -0.05], s: [0.66, 0.34, 0.62] },
    { p: [0.02, 0.06, 0.65], s: [0.63, 0.32, 0.66] },
    { p: [-0.04, 0.04, -0.66], s: [0.65, 0.33, 0.65] }
  ];
  if (species === 'baobab') return [
    { p: [0, 0.22, 0], s: [0.58, 0.67, 0.58] },
    { p: [0.63, -0.02, 0.05], s: [0.58, 0.45, 0.54] },
    { p: [-0.63, 0.03, -0.05], s: [0.56, 0.48, 0.53] },
    { p: [0.04, 0.01, 0.63], s: [0.55, 0.45, 0.58] },
    { p: [-0.05, 0.07, -0.62], s: [0.56, 0.46, 0.56] }
  ];
  if (species === 'wild-fig') return [
    { p: [0, 0.17, 0], s: [1.02, 0.9, 0.97] },
    { p: [0.87, -0.1, 0.1], s: [0.82, 0.76, 0.8] },
    { p: [-0.86, -0.1, -0.1], s: [0.83, 0.76, 0.82] },
    { p: [0.05, -0.05, 0.85], s: [0.81, 0.76, 0.8] },
    { p: [-0.08, 0.01, -0.84], s: [0.82, 0.77, 0.82] },
    { p: [0.12, 0.69, 0.05], s: [0.7, 0.63, 0.7] }
  ];
  return [
    { p: [0, 0.18, 0], s: [0.87, 0.93, 0.86] },
    { p: [0.76, -0.08, 0.08], s: [0.7, 0.79, 0.72] },
    { p: [-0.77, -0.06, -0.08], s: [0.73, 0.82, 0.72] },
    { p: [0.04, 0.04, 0.78], s: [0.7, 0.81, 0.74] },
    { p: [-0.06, 0.02, -0.76], s: [0.72, 0.82, 0.73] }
  ];
}

function setVertexColors(geometry, species, season) {
  const colors = geometry.getAttribute('color');
  const layers = geometry.getAttribute('aCanopyLayer');
  const teal = geometry.getAttribute('aCanopyTeal');
  const profile = new THREE.Color(treeCanopyProfile(species, season).color);
  const ramp = PALETTE.foliage.map((entry) => new THREE.Color(entry));
  const profileIndex = Math.max(0, PALETTE.foliage.indexOf(treeCanopyProfile(species, season).color));
  const tealColor = new THREE.Color(PALETTE.distantFoliage);
  const color = new THREE.Color();
  for (let index = 0; index < colors.count; index += 1) {
    const layer = Math.round(layers.getX(index));
    const isTeal = teal.getX(index) > 0.5;
    const rampIndex = Math.min(ramp.length - 1, profileIndex + (layer === 0 ? -1 : layer === 1 ? 0 : 1));
    color.copy(ramp[rampIndex] || profile);
    if (isTeal) color.lerp(tealColor, 0.42);
    colors.setXYZ(index, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
}

export function createForestCanopyGeometry(species, layerCount = 3) {
  const sphere = new THREE.SphereGeometry(1, 10, 7);
  const clusters = canopyClusters(species);
  const geometries = [];
  const count = THREE.MathUtils.clamp(Math.floor(layerCount) || 1, 1, 3);
  const layerScale = [1, 0.73, 0.51];
  const layerRise = [-0.08, 0.25, 0.53];
  const layerRotation = [0, 0.31, -0.24];
  for (let layer = 0; layer < count; layer += 1) {
    const scale = layerScale[layer];
    clusters.forEach(({ p, s }, clusterIndex) => {
      const geometry = transformGeometry(sphere, {
        position: [p[0] * scale, p[1] * scale + layerRise[layer], p[2] * scale],
        scale: [s[0] * scale, s[1] * scale * (0.92 + layer * 0.035), s[2] * scale],
        rotation: [layerRotation[layer] * 0.48, clusterIndex * 0.51 + layerRotation[layer], layerRotation[layer]]
      });
      const position = geometry.getAttribute('position');
      const layerValues = new Float32Array(position.count);
      const tealValues = new Float32Array(position.count);
      const baseRamp = Math.min(PALETTE.foliage.length - 1, layer + (clusterIndex % 2));
      const baseColor = new THREE.Color(PALETTE.foliage[baseRamp]);
      const useTeal = layer === 2 && ['miombo', 'wild-fig'].includes(species) && (clusterIndex === 1 || clusterIndex === 3);
      const colors = new Float32Array(position.count * 3);
      for (let vertex = 0; vertex < position.count; vertex += 1) {
        colors[vertex * 3] = baseColor.r;
        colors[vertex * 3 + 1] = baseColor.g;
        colors[vertex * 3 + 2] = baseColor.b;
        layerValues[vertex] = layer;
        tealValues[vertex] = useTeal ? 1 : 0;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('aCanopyLayer', new THREE.BufferAttribute(layerValues, 1));
      geometry.setAttribute('aCanopyTeal', new THREE.BufferAttribute(tealValues, 1));
      geometries.push(geometry);
    });
  }
  sphere.dispose();
  const geometry = combineGeometries(geometries);
  geometry.userData = { species, canopyLayers: count, shrinkingSkirts: true, tealAccents: species === 'miombo' || species === 'wild-fig' };
  return geometry;
}

function setCanopySaplingAttribute(geometry, trees) {
  const values = new Float32Array(trees.map((tree) => Number(tree.sizeClass === 'sapling')));
  geometry.setAttribute('aSaplingInstance', new THREE.InstancedBufferAttribute(values, 1));
}

function createCanopyMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true, vertexColors: true });
  const saplingColor = new THREE.Color(PALETTE.sapling);
  const linearSapling = saplingColor.toArray().slice(0, 3).map((value) => value.toFixed(6)).join(', ');
  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey;
  material.onBeforeCompile = function onBeforeCompileCanopy(shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSaplingInstance;\nvarying float vCanopySapling;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCanopySapling = aSaplingInstance;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCanopySapling;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(${linearSapling}), clamp(vCanopySapling, 0.0, 1.0));`);
  };
  material.customProgramCacheKey = function customCanopyCacheKey() {
    return `${previousCacheKey.call(this)}|castaway-sapling-palette-v1`;
  };
  material.userData.saplingColor = PALETTE.sapling;
  material.needsUpdate = true;
  return material;
}

function setTreeMatrix(mesh, index, tree, { elapsed = 0, canopy = false, coverage = 1 } = {}) {
  const gust = canopy ? Math.sin(elapsed * 0.76 + tree.phase) * 0.035 : 0;
  TEMP_OBJECT.position.set(
    tree.x,
    tree.y + (canopy ? (CANOPY_CENTERS[tree.species] || 6.3) * tree.scale : 0),
    tree.z
  );
  TEMP_OBJECT.rotation.set(gust * 0.5, tree.yaw + gust * 0.12, -gust);
  if (canopy) {
    const width = Math.sqrt(Math.max(0.04, coverage));
    TEMP_OBJECT.scale.set(tree.scale * width, tree.scale * Math.max(0.08, coverage), tree.scale * width);
  } else TEMP_OBJECT.scale.setScalar(tree.scale);
  TEMP_OBJECT.updateMatrix();
  mesh.setMatrixAt(index, TEMP_OBJECT.matrix);
}

function setCanopyColors(batch, season) {
  const profile = treeCanopyProfile(batch.species, season);
  setVertexColors(batch.canopy.geometry, batch.species, season);
  batch.trees.forEach((tree, index) => {
    const variation = ((index * 37 + Math.floor(tree.x * 11) + Math.floor(tree.z * 7)) % 9 - 4) * 0.006;
    const brightness = 1 + variation;
    batch.canopy.setColorAt(index, new THREE.Color().setRGB(brightness, brightness, brightness));
    setTreeMatrix(batch.canopy, index, tree, { canopy: true, coverage: profile.coverage });
  });
  if (batch.canopy.instanceColor) batch.canopy.instanceColor.needsUpdate = true;
  batch.canopy.instanceMatrix.needsUpdate = true;
}

function canopyLayerCount(species, quality) {
  return quality === 'eco' ? 1 : FOREST_CANOPY_LAYER_COUNTS[species] || 2;
}

export function createForestVisuals(scene, trees = [], { day = 1, quality = 'balanced' } = {}) {
  const batches = [];
  for (const species of SEASONAL_TREE_SPECIES) {
    const speciesTrees = trees.filter((tree) => tree.species === species);
    if (!speciesTrees.length) continue;
    const trunk = new THREE.InstancedMesh(
      createForestTrunkGeometry(species),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, flatShading: true, vertexColors: true }),
      speciesTrees.length
    );
    const branches = new THREE.InstancedMesh(
      combineGeometries(branchSegments(species)),
      new THREE.MeshStandardMaterial({ color: PALETTE.rock, roughness: 0.94, flatShading: true }),
      speciesTrees.length
    );
    const canopyGeometry = createForestCanopyGeometry(species, canopyLayerCount(species, quality));
    setCanopySaplingAttribute(canopyGeometry, speciesTrees);
    const canopy = new THREE.InstancedMesh(canopyGeometry, createCanopyMaterial(), speciesTrees.length);
    canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trunk.name = `${species} ring-banded trunks`;
    branches.name = `${species} branching crowns`;
    canopy.name = `${species} layered seasonal foliage`;
    trunk.castShadow = true;
    branches.castShadow = true;
    canopy.castShadow = true;
    trunk.receiveShadow = true;
    branches.receiveShadow = true;
    canopy.receiveShadow = true;

    speciesTrees.forEach((tree, index) => {
      setTreeMatrix(trunk, index, tree);
      setTreeMatrix(branches, index, tree);
    });
    trunk.instanceMatrix.needsUpdate = true;
    branches.instanceMatrix.needsUpdate = true;
    trunk.computeBoundingSphere();
    branches.computeBoundingSphere();
    canopy.computeBoundingSphere();
    scene.add(trunk, branches, canopy);
    batches.push({ species, trees: speciesTrees, trunk, branches, canopy, layerCount: canopy.geometry.userData.canopyLayers });
  }

  const visuals = { batches, season: forestSeasonForDay(day), quality };
  for (const batch of batches) {
    setCanopyColors(batch, visuals.season);
    batch.canopy.computeBoundingSphere();
  }
  return visuals;
}

export function setForestVisualQuality(visuals, quality = 'balanced') {
  if (!visuals || visuals.quality === quality) return false;
  for (const batch of visuals.batches) {
    const count = canopyLayerCount(batch.species, quality);
    if (count !== batch.layerCount) {
      const previous = batch.canopy.geometry;
      batch.canopy.geometry = createForestCanopyGeometry(batch.species, count);
      setCanopySaplingAttribute(batch.canopy.geometry, batch.trees);
      previous.dispose();
      batch.layerCount = count;
      setCanopyColors(batch, visuals.season);
      batch.canopy.computeBoundingSphere();
    }
  }
  visuals.quality = quality;
  return true;
}

export function updateForestVisuals(visuals, elapsed, day = 1) {
  if (!visuals) return;
  const season = forestSeasonForDay(day);
  if (season !== visuals.season) {
    visuals.season = season;
    for (const batch of visuals.batches) {
      setCanopyColors(batch, season);
      batch.canopy.computeBoundingSphere();
    }
  }
  for (const batch of visuals.batches) {
    const profile = treeCanopyProfile(batch.species, season);
    batch.trees.forEach((tree, index) => setTreeMatrix(batch.canopy, index, tree, {
      elapsed,
      canopy: true,
      coverage: profile.coverage
    }));
    batch.canopy.instanceMatrix.needsUpdate = true;
  }
}
