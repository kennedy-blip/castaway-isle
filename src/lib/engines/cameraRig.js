export function terrainSafeCameraPosition(target, desired, heightAt, { clearance = 0.55, sampleSpacing = 1.25, pullback = 0.5 } = {}) {
  const dx = desired.x - target.x;
  const dy = desired.y - target.y;
  const dz = desired.z - target.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.001) return { ...desired };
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

  return { ...desired };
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

export function keepCameraAboveGround(position, heightAt, clearance = 0.55) {
  const ground = heightAt(position.x, position.z);
  if (!Number.isFinite(ground)) return { ...position };
  return { x: position.x, y: Math.max(position.y, ground + clearance), z: position.z };
}
