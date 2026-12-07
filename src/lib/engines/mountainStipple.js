import * as THREE from 'three';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';
import { CANOPY_COVERAGE_HEIGHT } from './forestEcology.js';

const STIPPLE_COLORS = PALETTE.mountain.map((color) => new THREE.Color(color));

/** Low-poly, single-batch alpine vegetation used above the full-canopy treeline. */
export function createMountainStipple(scene, trees = [], { quality = 'balanced' } = {}) {
  const aboveTreeline = trees.filter((tree) => tree.y > CANOPY_COVERAGE_HEIGHT);
  if (!aboveTreeline.length) return null;
  const geometry = new THREE.ConeGeometry(0.34, 0.72, 5, 1);
  geometry.translate(0, 0.36, 0);
  geometry.userData = { kind: 'mountain-stipple', radialSegments: 5, instanced: true };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, aboveTreeline.length);
  const dummy = new THREE.Object3D();
  mesh.name = 'instanced above-treeline mountain stipple';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  aboveTreeline.forEach((tree, index) => {
    const phase = Number(tree.phase) || 0;
    const size = 0.32 + (Math.abs(Math.sin(phase + index * 0.83)) * 0.28);
    dummy.position.set(tree.x, tree.y + 0.025, tree.z);
    dummy.rotation.set(0, tree.yaw || 0, 0);
    dummy.scale.set(size, size, size);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.setColorAt(index, STIPPLE_COLORS[(index + Math.floor(Math.abs(phase) * 3)) % STIPPLE_COLORS.length]);
  });
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.visible = quality !== 'eco';
  mesh.userData.quality = quality;
  mesh.userData.treeline = CANOPY_COVERAGE_HEIGHT;
  scene.add(mesh);
  return mesh;
}

export function setMountainStippleQuality(mesh, quality = 'balanced') {
  if (!mesh || mesh.userData.quality === quality) return false;
  mesh.visible = quality !== 'eco';
  mesh.userData.quality = quality;
  return true;
}
