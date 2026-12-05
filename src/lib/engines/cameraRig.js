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

export function keepCameraAboveGround(position, heightAt, clearance = 0.55) {
  const ground = heightAt(position.x, position.z);
  if (!Number.isFinite(ground)) return { ...position };
  return { x: position.x, y: Math.max(position.y, ground + clearance), z: position.z };
}
