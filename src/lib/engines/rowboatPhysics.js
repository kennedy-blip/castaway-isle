const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const TAU = Math.PI * 2;

export const ROWBOAT_MAX_SPEED = 2.65;
export const ROWBOAT_REVERSE_SPEED = 1.15;
export const ROWBOAT_STROKE_ACCELERATION = 1.35;

export function createRowboatState({
  id = 'shore-skiff', x = 0, y = 0, z = 0, yaw = 0,
  vx = 0, vz = 0, oarPhase = 0, moored = true, aboard = false
} = {}) {
  return {
    id, x, y, z, yaw, vx, vz,
    speed: Math.hypot(vx, vz),
    oarPhase,
    moored: Boolean(moored),
    aboard: Boolean(aboard)
  };
}

/** Human-powered skiff motion: alternating strokes, water drag, and small tidal drift. */
export function stepRowboat(state, dt, {
  stroke = 0,
  steer = 0,
  current = { x: 0, z: 0 },
  surfaceY = null,
  moored = false
} = {}) {
  const delta = clamp(Number(dt) || 0, 0, 1 / 20);
  const row = clamp(Number(stroke) || 0, -1, 1);
  const turn = clamp(Number(steer) || 0, -1, 1);
  if (!delta || moored) {
    return {
      ...state,
      y: delta && Number.isFinite(surfaceY) ? surfaceY + 0.12 : state.y,
      vx: moored ? 0 : state.vx,
      vz: moored ? 0 : state.vz,
      speed: moored ? 0 : Math.hypot(state.vx, state.vz),
      ...(moored ? { moored: true } : {})
    };
  }

  const speed = Math.hypot(state.vx, state.vz);
  const yaw = state.yaw + turn * (0.2 + Math.min(speed, ROWBOAT_MAX_SPEED) * 0.28) * delta;
  const forwardX = Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const currentX = Number(current.x) || 0;
  const currentZ = Number(current.z) || 0;
  let vx = state.vx + (forwardX * row * ROWBOAT_STROKE_ACCELERATION + currentX * 0.22 - state.vx * 0.48) * delta;
  let vz = state.vz + (forwardZ * row * ROWBOAT_STROKE_ACCELERATION + currentZ * 0.22 - state.vz * 0.48) * delta;

  const longitudinal = vx * forwardX + vz * forwardZ;
  const maxSpeed = longitudinal < 0 ? ROWBOAT_REVERSE_SPEED : ROWBOAT_MAX_SPEED;
  const nextSpeed = Math.hypot(vx, vz);
  if (nextSpeed > maxSpeed) {
    const scale = maxSpeed / nextSpeed;
    vx *= scale;
    vz *= scale;
  }

  const rowingEffort = Math.max(Math.abs(row), Math.abs(turn) * 0.32);
  const oarPhase = (state.oarPhase + delta * rowingEffort * 7.2) % TAU;
  return {
    ...state,
    x: state.x + vx * delta,
    y: Number.isFinite(surfaceY) ? surfaceY + 0.12 : state.y,
    z: state.z + vz * delta,
    yaw,
    vx,
    vz,
    speed: Math.hypot(vx, vz),
    oarPhase,
    moored: false
  };
}
