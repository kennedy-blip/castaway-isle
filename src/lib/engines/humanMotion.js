const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export const HUMAN_TURN_RATE = 10;

export function getHumanFacingYaw(directionX = 0, directionZ = 0, minimumMagnitude = 0.05) {
  const x = Number.isFinite(Number(directionX)) ? Number(directionX) : 0;
  const z = Number.isFinite(Number(directionZ)) ? Number(directionZ) : 0;
  const threshold = Math.max(0, Number.isFinite(Number(minimumMagnitude)) ? Number(minimumMagnitude) : 0.05);
  if (Math.hypot(x, z) <= threshold) return null;
  // The character model faces local +Z, while world movement can point in any direction.
  return Math.atan2(x, z);
}

export function turnHumanYaw(currentYaw, targetYaw, dt, turnRate = HUMAN_TURN_RATE) {
  const current = Number.isFinite(Number(currentYaw)) ? Number(currentYaw) : 0;
  const target = Number.isFinite(Number(targetYaw)) ? Number(targetYaw) : current;
  const step = Math.max(0, Number(dt) || 0);
  const rate = Math.max(0, Number(turnRate) || 0);
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const next = current + difference * (1 - Math.exp(-rate * step));
  return Math.atan2(Math.sin(next), Math.cos(next));
}

export const HUMAN_MOVE_SPEED = Object.freeze({
  walk: 1.35,
  sprint: 4.4,
  crouch: 0.85,
  swim: 1.25,
  dive: 0.7
});

export function playerMoveSpeed({ swimming = false, diving = false, sprinting = false, crouching = false } = {}) {
  if (swimming) return diving ? HUMAN_MOVE_SPEED.dive : sprinting ? 1.65 : HUMAN_MOVE_SPEED.swim;
  if (crouching) return HUMAN_MOVE_SPEED.crouch;
  return sprinting ? HUMAN_MOVE_SPEED.sprint : HUMAN_MOVE_SPEED.walk;
}

export function selectHumanMotion({ speed = 0, sprinting = false, grounded = true, swimming = false } = {}) {
  if (swimming) return { clip: 'Idle', timeScale: 0.82, loop: true, state: 'swim' };
  if (!grounded) return { clip: 'Jump_Full_Short', timeScale: 1, loop: false, state: 'air' };
  if (speed < 0.12) return { clip: 'Idle', timeScale: 1, loop: true, state: 'idle' };
  if (sprinting) return { clip: 'Running_A', timeScale: clamp(speed / 3.8, 0.75, 1.45), loop: true, state: 'run' };
  return { clip: 'Walking_A', timeScale: clamp(speed / 1.45, 0.72, 1.45), loop: true, state: 'walk' };
}
