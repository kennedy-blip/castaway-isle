import * as THREE from 'three';

const CAMERA_COLLISION_NORMAL = new THREE.Vector3();
const CAMERA_COLLISION_RAYS = Object.freeze([
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]
]);

/** Keep a carried third-person pitch from aiming the first-person camera into terrain. */
export function clampFirstPersonEntryPitch(pitch) {
  const value = Number(pitch);
  return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, -0.12, 0.35);
}

export function terrainSafeCameraPosition(target, desired, heightAt, { clearance = 0.55, sampleSpacing = 1.25, pullback = 0.5 } = {}) {
  const dx = desired.x - target.x;
  const dy = desired.y - target.y;
  const dz = desired.z - target.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.001) return { x: desired.x, y: desired.y, z: desired.z };
  const steps = Math.max(2, Math.ceil(distance / Math.max(0.25, sampleSpacing)));

  for (let index = 1; index <= steps; index += 1) {
    const t = index / steps;
    const x = target.x + dx * t;
    const y = target.y + dy * t;
    const z = target.z + dz * t;
    const ground = heightAt(x, z);
    if (Number.isFinite(ground) && y < ground + clearance) {
      const safeT = Math.max(0, (index - 1) / steps - pullback / distance);
      return { x: target.x + dx * safeT, y: target.y + dy * safeT, z: target.z + dz * safeT };
    }
  }

  return { x: desired.x, y: desired.y, z: desired.z };
}

/** Pull a camera boom back to the nearest obstruction before it enters a mesh. */
export function geometrySafeCameraPosition(target, desired, raycaster, colliders = [], { clearance = 0.2 } = {}) {
  const dx = desired.x - target.x;
  const dy = desired.y - target.y;
  const dz = desired.z - target.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.001 || !raycaster?.ray || !Array.isArray(colliders) || colliders.length === 0) {
    return { x: desired.x, y: desired.y, z: desired.z };
  }

  const previousNear = raycaster.near;
  const previousFar = raycaster.far;
  let hit = null;
  try {
    raycaster.near = 0.015;
    raycaster.far = distance;
    raycaster.ray.origin.set(target.x, target.y, target.z);
    raycaster.ray.direction.set(dx / distance, dy / distance, dz / distance);
    hit = raycaster.intersectObjects(colliders, false).find((intersection) => intersection.distance > raycaster.near) || null;
  } finally {
    raycaster.near = previousNear;
    raycaster.far = previousFar;
  }
  if (!hit) return { x: desired.x, y: desired.y, z: desired.z };

  const safeDistance = Math.max(0, hit.distance - Math.max(0.02, Number(clearance) || 0));
  return {
    x: target.x + dx / distance * safeDistance,
    y: target.y + dy / distance * safeDistance,
    z: target.z + dz / distance * safeDistance
  };
}

/** Push the camera's near-field collision sphere out of nearby solid meshes. */
export function pushCameraOutOfGeometry(position, raycaster, colliders = [], { radius = 0.16, iterations = 2 } = {}) {
  let x = Number(position?.x) || 0;
  let y = Number(position?.y) || 0;
  let z = Number(position?.z) || 0;
  const extent = Math.max(0.02, Number(radius) || 0);
  if (!raycaster?.ray || !Array.isArray(colliders) || colliders.length === 0) return { x, y, z };

  const previousNear = raycaster.near;
  const previousFar = raycaster.far;
  try {
    raycaster.near = 0.001;
    raycaster.far = extent;
    for (let iteration = 0; iteration < Math.max(1, Math.floor(iterations)); iteration += 1) {
      let moved = false;
      for (const [dx, dy, dz] of CAMERA_COLLISION_RAYS) {
        raycaster.ray.origin.set(x, y, z);
        raycaster.ray.direction.set(dx, dy, dz);
        const hit = raycaster.intersectObjects(colliders, false).find((intersection) => intersection.distance > raycaster.near && intersection.face);
        if (!hit) continue;
        const penetration = extent - hit.distance + 0.012;
        if (penetration <= 0) continue;
        CAMERA_COLLISION_NORMAL.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
        x += CAMERA_COLLISION_NORMAL.x * penetration;
        y += CAMERA_COLLISION_NORMAL.y * penetration;
        z += CAMERA_COLLISION_NORMAL.z * penetration;
        moved = true;
      }
      if (!moved) break;
    }
  } finally {
    raycaster.near = previousNear;
    raycaster.far = previousFar;
  }
  return { x, y, z };
}

export function firstPersonCameraPose(player, yaw, pitch, { eyeHeight = 1.57, cameraOffset = 0.06, lookDistance = 12, lookPitchScale = 9 } = {}) {
  const target = { x: player.x, y: player.y + eyeHeight, z: player.z };
  const directionScale = Math.cos(pitch);
  const position = {
    x: player.x - Math.sin(yaw) * directionScale * cameraOffset,
    y: target.y + Math.sin(pitch),
    z: player.z + Math.cos(yaw) * directionScale * cameraOffset
  };
  const lookAt = {
    x: target.x + Math.sin(yaw) * lookDistance,
    y: target.y + Math.sin(pitch) * lookPitchScale,
    z: target.z - Math.cos(yaw) * lookDistance
  };
  return { target, position, lookAt };
}

/** Keep an on-foot first-person target above terrain even when a loaded save is stale. */
export function terrainSafeFirstPersonCameraPose(player, yaw, pitch, heightAt, options = {}) {
  const ground = typeof heightAt === 'function' ? heightAt(player.x, player.z) : NaN;
  const playerY = Number.isFinite(player.y) ? player.y : 0;
  const safeY = !player.swimming && Number.isFinite(ground) ? Math.max(playerY, ground) : playerY;
  return firstPersonCameraPose({ ...player, y: safeY }, yaw, pitch, options);
}

export function keepCameraAboveGround(position, heightAt, clearance = 0.55) {
  const ground = heightAt(position.x, position.z);
  if (!Number.isFinite(ground)) return { x: position.x, y: position.y, z: position.z };
  return { x: position.x, y: Math.max(position.y, ground + clearance), z: position.z };
}
