import test from 'node:test';
import assert from 'node:assert/strict';
import { getInteractableHighlightIntensity, INTERACTABLE_HIGHLIGHT_PERIOD_SECONDS } from './resourceHighlight.js';

test('interactable rim pulse completes a gentle cycle in about 0.8 seconds', () => {
  const firstPeak = getInteractableHighlightIntensity(0.2);
  const trough = getInteractableHighlightIntensity(0.6);
  const nextPeak = getInteractableHighlightIntensity(1.0);
  assert.ok(firstPeak > 0.95);
  assert.ok(trough < 0.15);
  assert.ok(Math.abs(firstPeak - nextPeak) < 1e-12);
  assert.equal(INTERACTABLE_HIGHLIGHT_PERIOD_SECONDS / 2, 0.4);
});

test('reduced motion and reduced flashes use a steady readable highlight', () => {
  const staticIntensity = getInteractableHighlightIntensity(0.23, { staticCue: true });
  assert.equal(staticIntensity, 0.66);
  assert.equal(getInteractableHighlightIntensity(2, { staticCue: true }), staticIntensity);
  assert.equal(getInteractableHighlightIntensity(Number.NaN), getInteractableHighlightIntensity(0));
});
