// Small height changes are walked down; larger drops leave the ground and enter gravity.
export const GROUNDED_STEP_DOWN = 0.45;
export const JUMP_BUFFER_SECONDS = 0.1;
export const COYOTE_TIME_SECONDS = 0.1;

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

// Matches the old dt * response blend at 60 Hz, while remaining smooth at other frame deltas.
export function motionEaseFactor(dt, response, referenceHz = 60) {
  const step = Math.max(0, Number(dt) || 0);
  const rate = clamp(Number(response) || 0, 0, referenceHz);
  const hz = Math.max(1, Number(referenceHz) || 60);
  if (step === 0 || rate === 0) return 0;
  const referenceBlend = clamp(rate / hz, 0, 1);
  return 1 - Math.pow(1 - referenceBlend, step * hz);
}

export function stepGroundMotion({ y, vy = 0, grounded = true, coyoteTime = 0 }, landed, { dt = 0, jump = false, bufferedJump = false } = {}) {
  const step = Math.max(0, Number(dt) || 0);
  let nextY = y;
  let nextVy = vy;
  let nextGrounded = grounded;
  let nextCoyoteTime = grounded
    ? COYOTE_TIME_SECONDS
    : Math.max(0, (Number(coyoteTime) || 0) - step);
  let jumped = false;
  let landedThisStep = false;

  if (nextGrounded && nextY > landed + GROUNDED_STEP_DOWN) {
    nextGrounded = false;
    nextVy = 0;
  } else if (nextGrounded && nextY > landed) {
    nextY = landed;
    nextVy = 0;
  }

  if (jump && (nextGrounded || nextCoyoteTime > 0)) {
    nextVy = 6.5;
    nextGrounded = false;
    nextCoyoteTime = 0;
    jumped = true;
  }
  if (!nextGrounded) {
    nextVy -= 18 * step;
    nextY += nextVy * step;
  }
  if (nextY <= landed) {
    landedThisStep = true;
    nextY = landed;
    nextVy = 0;
    nextGrounded = true;
    nextCoyoteTime = COYOTE_TIME_SECONDS;
    // A buffered tap on the landing tick is accepted; a held jump keeps its old next-tick behavior.
    if (bufferedJump && !jumped) {
      nextVy = 6.5;
      nextGrounded = false;
      nextCoyoteTime = 0;
      jumped = true;
    }
  }

  return { y: nextY, vy: nextVy, grounded: nextGrounded, coyoteTime: nextCoyoteTime, jumped, landed: landedThisStep };
}
