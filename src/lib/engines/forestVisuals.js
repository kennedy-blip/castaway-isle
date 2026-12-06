import * as THREE from 'three';
import { SEASONAL_TREE_SPECIES, forestSeasonForDay, treeCanopyProfile } from './forestEcology.js';

const UP = new THREE.Vector3(0, 1, 0);
const TEMP_OBJECT = new THREE.Object3D();
const BASE_COLORS = Object.freeze({ miombo: '#765b43', acacia: '#81765e', 'wild-fig': '#6d4d37', baobab: '#a89a7c' });
const CANOPY_CENTERS = Object.freeze({ miombo: 6.15, acacia: 6.7, 'wild-fig': 6.55, baobab: 5.55 });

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
  const indices = [];
  let offset = 0;
  for (const source of geometries) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let index = 0; index < position.count; index += 1) {
      positions.push(position.getX(index), position.getY(index), position.getZ(index));
      if (normal) normals.push(normal.getX(index), normal.getY(index), normal.getZ(index));
      else normals.push(0, 1, 0);
      indices.push(offset++);
    }
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function createTrunkGeometry(species) {
  const heights = { miombo: 7.2, acacia: 7.8, 'wild-fig': 7.6, baobab: 5.8 };
  const height = heights[species] || 7.3;
  const topRadius = species === 'baobab' ? 0.52 : species === 'wild-fig' ? 0.24 : 0.13;
  const bottomRadius = species === 'baobab' ? 0.98 : species === 'wild-fig' ? 0.52 : species === 'acacia' ? 0.42 : 0.47;
  const trunk = transformGeometry(
    new THREE.CylinderGeometry(topRadius, bottomRadius, height, species === 'baobab' ? 10 : 8, 10),
    { position: [0, height / 2, 0] }
  );
  return trunk;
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

function createCanopyGeometry(species) {
  const sphere = new THREE.SphereGeometry(1, 10, 7);
  const clusters = canopyClusters(species).map(({ p, s }, index) => transformGeometry(sphere, {
    position: p,
    scale: s,
    rotation: [index * 0.17, index * 0.51, index * 0.11]
  }));
  sphere.dispose();
  return combineGeometries(clusters);
}

function setTreeMatrix(mesh, index, tree, { elapsed = 0, canopy = false, coverage = 1 } = {}) {
  const gust = canopy ? Math.sin(elapsed * 0.76 + tree.phase) * 0.035 : 0;
  TEMP_OBJECT.position.set(
    tree.x,
    tree.y + (canopy ? (CANOPY_CENTERS[tree.species] || 6.3) * tree.scale : 0),
    tree.z
  );
  TEMP_OBJECT.rotation.set(gust * 0.5, tree.yaw, -gust);
  if (canopy) {
    const width = Math.sqrt(Math.max(0.04, coverage));
    TEMP_OBJECT.scale.set(tree.scale * width, tree.scale * Math.max(0.08, coverage), tree.scale * width);
  } else TEMP_OBJECT.scale.setScalar(tree.scale);
  TEMP_OBJECT.updateMatrix();
  mesh.setMatrixAt(index, TEMP_OBJECT.matrix);
}

function setCanopyColors(batch, season) {
  const profile = treeCanopyProfile(batch.species, season);
  const base = new THREE.Color(profile.color);
  batch.trees.forEach((tree, index) => {
    const variation = ((index * 37 + Math.floor(tree.x * 11) + Math.floor(tree.z * 7)) % 9 - 4) * 0.018;
    const color = base.clone().offsetHSL(variation * 0.16, variation * 0.12, variation);
    batch.canopy.setColorAt(index, color);
    setTreeMatrix(batch.canopy, index, tree, { canopy: true, coverage: profile.coverage });
  });
  if (batch.canopy.instanceColor) batch.canopy.instanceColor.needsUpdate = true;
  batch.canopy.instanceMatrix.needsUpdate = true;
}

export function createForestVisuals(scene, trees = [], { day = 1 } = {}) {
  const batches = [];
  for (const species of SEASONAL_TREE_SPECIES) {
    const speciesTrees = trees.filter((tree) => tree.species === species);
    if (!speciesTrees.length) continue;
    const barkColor = BASE_COLORS[species];
    const trunk = new THREE.InstancedMesh(
      createTrunkGeometry(species),
      new THREE.MeshStandardMaterial({ color: barkColor, roughness: 0.95, flatShading: true }),
      speciesTrees.length
    );
    const branches = new THREE.InstancedMesh(
      combineGeometries(branchSegments(species)),
      new THREE.MeshStandardMaterial({ color: barkColor, roughness: 0.94, flatShading: true }),
      speciesTrees.length
    );
    const canopy = new THREE.InstancedMesh(
      createCanopyGeometry(species),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true }),
      speciesTrees.length
    );
    canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trunk.name = `${species} woodland trunks`;
    branches.name = `${species} branching crowns`;
    canopy.name = `${species} seasonal foliage`;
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
    batches.push({ species, trees: speciesTrees, trunk, branches, canopy });
  }

  const visuals = { batches, season: forestSeasonForDay(day) };
  for (const batch of batches) {
    setCanopyColors(batch, visuals.season);
    batch.canopy.computeBoundingSphere();
  }
  return visuals;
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
