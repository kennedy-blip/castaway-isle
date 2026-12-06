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

/** Lightweight ground-follow steering; the pet stays in its chosen lane beside or ahead of the survivor. */
export function stepCompanion(runtime, player, {
  dt = 1 / 60,
  species = 'dog',
  mode = 'follow',
  heightAt = () => 1,
  seaLevel = 0,
  supported = false,
  supportY = 0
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
  const facePlayer = Math.hypot(numberOr(player.x) - runtime.x, numberOr(player.z) - runtime.z);
  if (distance < 0.45) {
    return {
      ...runtime,
      x: runtime.x,
      y: safe.ground + 0.025,
      z: runtime.z,
      yaw: facePlayer > 0.1 ? Math.atan2(numberOr(player.x) - runtime.x, numberOr(player.z) - runtime.z) : runtime.yaw,
      vx: 0,
      vz: 0
    };
  }

  const baseSpeed = species === 'cat' ? 4.25 : 4.8;
  const maxSpeed = distance > 12 ? 7.2 : distance > 5 ? baseSpeed + 0.8 : baseSpeed;
  const travel = Math.min(distance, maxSpeed * step);
  const x = runtime.x + dx / distance * travel;
  const z = runtime.z + dz / distance * travel;
  const ground = supported ? numberOr(supportY) : groundAt(heightAt, x, z, seaLevel);
  if (ground === null) return { ...runtime, vx: 0, vz: 0 };

  return {
    x,
    y: ground + 0.025,
    z,
    yaw: Math.atan2(dx, dz),
    vx: dx / distance * maxSpeed,
    vz: dz / distance * maxSpeed
  };
}
