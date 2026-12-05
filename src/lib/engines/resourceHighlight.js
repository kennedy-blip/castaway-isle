const TAU = Math.PI * 2;

export const INTERACTABLE_HIGHLIGHT_PERIOD_SECONDS = 0.8;

export function getInteractableHighlightIntensity(elapsedSeconds, { staticCue = false } = {}) {
  if (staticCue) return 0.66;
  const time = Number.isFinite(Number(elapsedSeconds)) ? Number(elapsedSeconds) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(time * TAU / INTERACTABLE_HIGHLIGHT_PERIOD_SECONDS);
  return 0.12 + pulse * 0.88;
}
