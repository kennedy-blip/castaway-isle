export function glassTelemetry({ wind = 3, stress = 0.2, sunElevation = 0.5 } = {}) {
  return {
    hue: 165 + Math.min(55, wind * 2.1),
    flow: 0.2 + Math.min(1, wind / 18) * 1.8,
    ripple: 0.5 + Math.max(0, Math.min(1, stress)) * 3,
    brightness: 0.35 + Math.max(0, Math.min(1, sunElevation)) * 0.48
  };
}
