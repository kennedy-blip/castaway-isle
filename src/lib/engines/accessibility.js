export const ACCESSIBILITY_COLOR_PALETTES = Object.freeze({
  standard: Object.freeze({
    accent: '#8ce4c4',
    health: '#f18b7a',
    food: '#f0b36e',
    water: '#81d5db',
    energy: '#d3d68a',
    warning: '#eab657',
    critical: '#f36b5e',
    landmark: '#83e4c6'
  }),
  deuteranopia: Object.freeze({
    accent: '#56b4e9',
    health: '#d55e00',
    food: '#e69f00',
    water: '#0072b2',
    energy: '#cc79a7',
    warning: '#f0e442',
    critical: '#d55e00',
    landmark: '#f0e442'
  }),
  protanopia: Object.freeze({
    accent: '#0072b2',
    health: '#d55e00',
    food: '#e69f00',
    water: '#56b4e9',
    energy: '#cc79a7',
    warning: '#f0e442',
    critical: '#d55e00',
    landmark: '#f0e442'
  }),
  tritanopia: Object.freeze({
    accent: '#cc79a7',
    health: '#d55e00',
    food: '#cc79a7',
    water: '#009e73',
    energy: '#e69f00',
    warning: '#d55e00',
    critical: '#d55e00',
    landmark: '#cc79a7'
  })
});

export const ACCESSIBILITY_HIGH_CONTRAST_PALETTE = Object.freeze({
  accent: '#ffea00',
  health: '#ffffff',
  food: '#ffffff',
  water: '#ffffff',
  energy: '#ffffff',
  warning: '#ffea00',
  critical: '#ffffff',
  landmark: '#ffea00'
});

export const ACCESSIBILITY_CONTRAST_TARGETS = Object.freeze({
  normal: Object.freeze({ foreground: '#eff3e8', muted: '#b7c4bc', background: '#09191a', ratio: 4.5 }),
  high: Object.freeze({ foreground: '#ffffff', muted: '#ffffff', background: '#000000', ratio: 7 })
});

export function normalizeColorPalette(value) {
  return Object.hasOwn(ACCESSIBILITY_COLOR_PALETTES, value) ? value : 'standard';
}

function channelToLinear(value) {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex) {
  const color = String(hex || '').replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(color)) throw new TypeError(`Expected a six-digit hex color, received ${hex}`);
  const [red, green, blue] = [0, 2, 4].map((offset) => channelToLinear(Number.parseInt(color.slice(offset, offset + 2), 16)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(foreground, background) {
  const luminanceA = relativeLuminance(foreground);
  const luminanceB = relativeLuminance(background);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}
