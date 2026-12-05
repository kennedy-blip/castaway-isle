import * as THREE from 'three';

const DEFAULT_INSTANCE_COLOR = new THREE.Color(1, 1, 1);
const HIDDEN_INSTANCE_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Turns logical gatherable nodes into one InstancedMesh per resource type.
 * The lightweight node records retain stable world positions/IDs for gameplay;
 * visual availability and highlighting are changed per instance, not per mesh.
 */
export function createInstancedResourceBatches(scene, nodes, { geometries, materials } = {}) {
  const byType = new Map();
  for (const node of nodes) {
    const type = node.userData?.resource;
    if (!type || !geometries?.[type] || !materials?.[type]) {
      throw new Error(`Missing geometry or material for resource type "${type || 'unknown'}".`);
    }
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(node);
  }

  const meshes = [];
  const dummy = new THREE.Object3D();
  for (const [type, items] of byType) {
    const mesh = new THREE.InstancedMesh(geometries[type], materials[type], items.length);
    mesh.name = `instanced island ${type} resources`;
    mesh.userData.resourceType = type;
    mesh.castShadow = true;
    mesh.receiveShadow = false;

    items.forEach((node, instanceId) => {
      dummy.position.copy(node.position);
      if (node.rotation) dummy.rotation.copy(node.rotation);
      if (node.scale?.isVector3) dummy.scale.copy(node.scale);
      else dummy.scale.setScalar(Number.isFinite(node.scale) ? node.scale : 1);
      dummy.updateMatrix();

      node.matrix = dummy.matrix.clone();
      node.mesh = mesh;
      node.instanceId = instanceId;
      node.visible = node.userData.available !== false;
      node.userData.available = node.visible;
      mesh.setMatrixAt(instanceId, node.visible ? node.matrix : HIDDEN_INSTANCE_MATRIX);
      mesh.setColorAt(instanceId, DEFAULT_INSTANCE_COLOR);
    });

    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    meshes.push(mesh);
  }
  return { meshes, instanceCount: nodes.length, batchCount: meshes.length };
}

export function setInstancedResourceVisible(node, visible) {
  if (!node?.mesh || !Number.isInteger(node.instanceId) || !node.matrix) return false;
  node.visible = Boolean(visible);
  node.userData.available = node.visible;
  node.mesh.setMatrixAt(node.instanceId, node.visible ? node.matrix : HIDDEN_INSTANCE_MATRIX);
  node.mesh.instanceMatrix.needsUpdate = true;
  return true;
}

export function setInstancedResourceColor(node, color) {
  if (!node?.mesh || !Number.isInteger(node.instanceId) || !color?.isColor || !node.mesh.instanceColor) return false;
  node.mesh.setColorAt(node.instanceId, color);
  node.mesh.instanceColor.needsUpdate = true;
  return true;
}
