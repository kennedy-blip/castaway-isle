// Small height changes are walked down; larger drops leave the ground and enter gravity.
export const GROUNDED_STEP_DOWN = 0.45;

export function stepGroundMotion({ y, vy = 0, grounded = true }, landed, { dt = 0, jump = false } = {}) {
  let nextY = y;
  let nextVy = vy;
  let nextGrounded = grounded;

  if (nextGrounded && nextY > landed + GROUNDED_STEP_DOWN) {
    nextGrounded = false;
    nextVy = 0;
  } else if (nextGrounded && nextY > landed) {
    nextY = landed;
    nextVy = 0;
  }

  if (jump && nextGrounded) {
    nextVy = 6.5;
    nextGrounded = false;
  }
  if (!nextGrounded) {
    nextVy -= 18 * dt;
    nextY += nextVy * dt;
  }
  if (nextY <= landed) {
    nextY = landed;
    nextVy = 0;
    nextGrounded = true;
  }

  return { y: nextY, vy: nextVy, grounded: nextGrounded };
}
