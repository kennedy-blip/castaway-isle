const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function obstacleEnabled(obstacle) {
  if (!obstacle || obstacle.enabled === false) return false;
  if (typeof obstacle.isEnabled === 'function' && !obstacle.isEnabled()) return false;
  if (obstacle.source?.userData?.available === false || obstacle.source?.visible === false) return false;
  return true;
}

function obstacleBlocksHeight(obstacle, footY) {
  const height = Number(obstacle.height);
  if (!Number.isFinite(height)) return true;
  const baseY = Number.isFinite(Number(obstacle.y)) ? Number(obstacle.y) : -Infinity;
  return Number(footY) <= baseY + height - 0.04;
}

function pointSegmentDistanceSquared(x, z, obstacle) {
  const dx = obstacle.x2 - obstacle.x1;
  const dz = obstacle.z2 - obstacle.z1;
  const lengthSquared = dx * dx + dz * dz;
  const projection = lengthSquared > 1e-10
    ? clamp(((x - obstacle.x1) * dx + (z - obstacle.z1) * dz) / lengthSquared, 0, 1)
    : 0;
  const closestX = obstacle.x1 + projection * dx;
  const closestZ = obstacle.z1 + projection * dz;
  return (x - closestX) ** 2 + (z - closestZ) ** 2;
}

export function isPositionBlocked(x, z, obstacles = [], { radius = 0.38, footY = 0 } = {}) {
  for (const obstacle of obstacles) {
    if (!obstacleEnabled(obstacle) || !obstacleBlocksHeight(obstacle, footY)) continue;
    const clearance = Math.max(0, Number(obstacle.radius) || 0) + Math.max(0, Number(radius) || 0);
    const distanceSquared = obstacle.type === 'segment'
      ? pointSegmentDistanceSquared(x, z, obstacle)
      : (x - obstacle.x) ** 2 + (z - obstacle.z) ** 2;
    if (distanceSquared < clearance * clearance) return true;
  }
  return false;
}

/**
 * Move a ground actor against circular trunks/boulders and line-segment walls.
 * Sub-stepping prevents fast movement from tunnelling through narrow obstacles;
 * resolving X then Z leaves a usable slide along their edges.
 */
export function moveCircleWithObstacles(position, dx, dz, obstacles = [], {
  radius = 0.38,
  footY = 0,
  worldHalf = Infinity,
  maxSubstep = 0.16
} = {}) {
  const startX = Number(position?.x) || 0;
  const startZ = Number(position?.z) || 0;
  const moveX = Number(dx) || 0;
  const moveZ = Number(dz) || 0;
  const distance = Math.max(Math.abs(moveX), Math.abs(moveZ));
  const steps = Math.max(1, Math.ceil(distance / Math.max(0.04, maxSubstep)));
  const stepX = moveX / steps;
  const stepZ = moveZ / steps;
  let x = startX;
  let z = startZ;
  let blockedX = false;
  let blockedZ = false;

  for (let step = 0; step < steps; step += 1) {
    const candidateX = clamp(x + stepX, -worldHalf, worldHalf);
    if (candidateX !== x && !isPositionBlocked(candidateX, z, obstacles, { radius, footY })) x = candidateX;
    else if (candidateX !== x || stepX !== 0) blockedX = true;

    const candidateZ = clamp(z + stepZ, -worldHalf, worldHalf);
    if (candidateZ !== z && !isPositionBlocked(x, candidateZ, obstacles, { radius, footY })) z = candidateZ;
    else if (candidateZ !== z || stepZ !== 0) blockedZ = true;
  }

  return {
    x,
    z,
    dx: x - startX,
    dz: z - startZ,
    blockedX,
    blockedZ
  };
}
