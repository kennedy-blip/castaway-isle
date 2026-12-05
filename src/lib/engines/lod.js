/** Hysteretic distance gate: enter only inside `showDistance`, but remain active until `hideDistance`. */
export function isDistanceLodActive(currentlyActive, distance, showDistance, hideDistance) {
  const near = Math.max(0, Number(showDistance) || 0);
  const far = Math.max(near, Number(hideDistance) || near);
  if (!Number.isFinite(distance) || distance < 0) return false;
  return currentlyActive ? distance <= far : distance < near;
}
