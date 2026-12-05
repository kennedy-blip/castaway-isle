import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCESSIBILITY_COLOR_PALETTES,
  ACCESSIBILITY_CONTRAST_TARGETS,
  ACCESSIBILITY_HIGH_CONTRAST_PALETTE,
  contrastRatio,
  normalizeColorPalette
} from './accessibility.js';

test('default UI foreground and secondary text meet WCAG AA contrast against the primary dark surface', () => {
  const { foreground, muted, background, ratio: target } = ACCESSIBILITY_CONTRAST_TARGETS.normal;
  assert.ok(contrastRatio(foreground, background) >= target);
  assert.ok(contrastRatio(muted, background) >= target);
});

test('high-contrast mode uses a 7:1 black-and-white text pairing', () => {
  const { foreground, muted, background, ratio: target } = ACCESSIBILITY_CONTRAST_TARGETS.high;
  assert.ok(contrastRatio(foreground, background) >= target);
  assert.ok(contrastRatio(muted, background) >= target);
});

test('high-contrast indicator palette uses bright, non-colour-only cues', () => {
  assert.equal(ACCESSIBILITY_HIGH_CONTRAST_PALETTE.landmark, '#ffea00');
  assert.equal(ACCESSIBILITY_HIGH_CONTRAST_PALETTE.health, '#ffffff');
  assert.equal(ACCESSIBILITY_HIGH_CONTRAST_PALETTE.warning, '#ffea00');
});

test('color-blind palette ids are validated and each palette provides distinct cue colors', () => {
  assert.equal(normalizeColorPalette('deuteranopia'), 'deuteranopia');
  assert.equal(normalizeColorPalette('not-a-palette'), 'standard');
  for (const palette of Object.values(ACCESSIBILITY_COLOR_PALETTES)) {
    assert.ok(palette.accent);
    assert.ok(palette.health);
    assert.ok(palette.food);
    assert.ok(palette.water);
    assert.ok(palette.energy);
    assert.ok(palette.landmark);
  }
  assert.notEqual(ACCESSIBILITY_COLOR_PALETTES.deuteranopia.water, ACCESSIBILITY_COLOR_PALETTES.deuteranopia.health);
});
