const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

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
