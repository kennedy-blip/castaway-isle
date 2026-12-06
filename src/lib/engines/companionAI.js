import { moveCircleWithObstacles } from './worldCollision.js';

export const COMPANION_SPECIES = Object.freeze(['dog', 'cat']);
export const COMPANION_MODES = Object.freeze(['follow', 'stay']);
export const DEFAULT_COMPANION = Object.freeze({ species: 'dog', mode: 'follow' });

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const numberOr = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function normalizeCompanion(value) {
  if (!value || !COMPANION_SPECIES.includes(value.species)) return null;
  return {
    species: value.species,
    mode: COMPANION_MODES.includes(value.mode) ? value.mode : 'follow'
  };
}

/** Use for fresh worlds and old saves that predate the companion feature. */
export function companionOrDefault(value) {
  return normalizeCompanion(value) || { ...DEFAULT_COMPANION };
}

export function createCompanionChoice(species, previous = null) {
  if (!COMPANION_SPECIES.includes(species)) return null;
  return { species, mode: normalizeCompanion(previous)?.mode || 'follow' };
}

export function setCompanionMode(companion, mode) {
  const normalized = normalizeCompanion(companion);
  if (!normalized || !COMPANION_MODES.includes(mode)) return normalized;
  return { ...normalized, mode };
}

export function companionFollowPoint(player, distance = 0.38, side = 1.05) {
  const yaw = numberOr(player?.yaw);
  const forwardX = Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = Math.sin(yaw);
  // In first-person the pet stays far enough ahead that its body clears the
  // lower edge of the view, while a small side offset keeps it visible on a
  // narrow portrait viewport instead of hiding behind the survivor.
  const followDistance = player?.firstPerson ? -2.9 : distance;
  const followSide = player?.firstPerson ? 0.6 : side;
  return {
    x: numberOr(player?.x) - forwardX * followDistance - rightX * followSide,
    z: numberOr(player?.z) - forwardZ * followDistance - rightZ * followSide
  };
}

function groundAt(heightAt, x, z, seaLevel) {
  const height = Number(heightAt?.(x, z));
  return Number.isFinite(height) && height > seaLevel + 0.7 ? height : null;
}

function findDryTarget(point, heightAt, seaLevel) {
  const direct = groundAt(heightAt, point.x, point.z, seaLevel);
  if (direct !== null) return { ...point, ground: direct };
  for (const radius of [1.5, 3, 4.5, 6]) {
    for (let step = 0; step < 12; step += 1) {
      const angle = step / 12 * Math.PI * 2;
      const x = point.x + Math.cos(angle) * radius;
      const z = point.z + Math.sin(angle) * radius;
      const ground = groundAt(heightAt, x, z, seaLevel);
      if (ground !== null) return { x, z, ground };
    }
  }
  return null;
}

export function createCompanionRuntime(player, heightAt, seaLevel = 0) {
  const point = companionFollowPoint(player);
  const safe = findDryTarget(point, heightAt, seaLevel);
  const ground = safe?.ground ?? numberOr(heightAt?.(point.x, point.z), numberOr(player?.y));
  return {
    x: safe?.x ?? point.x,
    y: ground + 0.025,
    z: safe?.z ?? point.z,
    yaw: numberOr(player?.yaw),
    vx: 0,
    vz: 0
  };
}

/** Accelerated, terrain-safe steering with a small arrival band and obstacle sliding. */
export function stepCompanion(runtime, player, {
  dt = 1 / 60,
  species = 'dog',
  mode = 'follow',
  heightAt = () => 1,
  seaLevel = 0,
  supported = false,
  supportY = 0,
  obstacles = [],
  radius = species === 'cat' ? 0.26 : 0.32,
  worldHalf = Infinity
} = {}) {
  if (!runtime || !player) return runtime;
  const step = clamp(numberOr(dt), 0, 0.1);
  if (!step) return runtime;
  if (mode === 'stay') return { ...runtime, vx: 0, vz: 0 };

  const wanted = companionFollowPoint(player);
  const safe = supported ? { ...wanted, ground: numberOr(supportY) } : findDryTarget(wanted, heightAt, seaLevel);
  if (!safe) return { ...runtime, vx: 0, vz: 0 };

  const dx = safe.x - runtime.x;
  const dz = safe.z - runtime.z;
  const distance = Math.hypot(dx, dz);
  const arrivalRadius = 0.4;
  const baseSpeed = species === 'cat' ? 4.45 : 4.9;
  const maxSpeed = distance > 10 ? (species === 'cat' ? 6.7 : 7.2) : baseSpeed;
  const desiredSpeed = Math.min(maxSpeed, Math.max(0, distance - arrivalRadius) * 7);
  const desiredVx = distance > 1e-5 ? dx / distance * desiredSpeed : 0;
  const desiredVz = distance > 1e-5 ? dz / distance * desiredSpeed : 0;
  let vx = numberOr(runtime.vx);
  let vz = numberOr(runtime.vz);
  const velocityDeltaX = desiredVx - vx;
  const velocityDeltaZ = desiredVz - vz;
  const velocityDelta = Math.hypot(velocityDeltaX, velocityDeltaZ);
  const acceleration = species === 'cat' ? 11.5 : 13;
  const maxVelocityChange = acceleration * step;
  const blend = velocityDelta > maxVelocityChange && velocityDelta > 1e-8
    ? maxVelocityChange / velocityDelta
    : 1;
  vx += velocityDeltaX * blend;
  vz += velocityDeltaZ * blend;

  let travel = Math.hypot(vx, vz) * step;
  const remaining = Math.max(0, distance - arrivalRadius);
  if (travel > remaining && travel > 1e-8) {
    const scale = remaining / travel;
    vx *= scale;
    vz *= scale;
    travel = remaining;
  }
  const movement = supported
    ? { x: runtime.x + vx * step, z: runtime.z + vz * step, dx: vx * step, dz: vz * step }
    : moveCircleWithObstacles({ x: runtime.x, z: runtime.z }, vx * step, vz * step, obstacles, {
      radius, footY: runtime.y, worldHalf
    });
  const x = movement.x;
  const z = movement.z;
  const ground = supported ? numberOr(supportY) : groundAt(heightAt, x, z, seaLevel);
  if (ground === null) return { ...runtime, vx: 0, vz: 0 };

  const actualVx = movement.dx / step;
  const actualVz = movement.dz / step;
  const actualSpeed = Math.hypot(actualVx, actualVz);
  const facePlayer = Math.hypot(numberOr(player.x) - x, numberOr(player.z) - z);
  const targetYaw = actualSpeed > 0.16
    ? Math.atan2(actualVx, actualVz)
    : facePlayer > 0.1 ? Math.atan2(numberOr(player.x) - x, numberOr(player.z) - z) : numberOr(runtime.yaw);
  const yawDelta = Math.atan2(Math.sin(targetYaw - numberOr(runtime.yaw)), Math.cos(targetYaw - numberOr(runtime.yaw)));
  const yaw = numberOr(runtime.yaw) + yawDelta * (1 - Math.exp(-step * 6.5));

  return {
    x,
    y: ground + 0.025,
    z,
    yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
    vx: actualVx,
    vz: actualVz
  };
}
