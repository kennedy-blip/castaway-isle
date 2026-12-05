import { solarPosition } from './timeOfDay.js';

export function skyLighting(hour, day = 1, latitude = -12) {
  const sun = solarPosition(hour, Math.max(1, day), latitude);
  const daylight = Math.max(0, Math.min(1, (sun.elevationDegrees + 8) / 50));
  const dawn = Math.max(0, 1 - Math.abs(hour - 6.2) / 2.7);
  const dusk = Math.max(0, 1 - Math.abs(hour - 17.8) / 2.7);
  return {
    sun,
    daylight,
    twilight: Math.max(dawn, dusk),
    ambient: 0.12 + daylight * 1.1,
    sunIntensity: 0.18 + daylight * 2.55,
    fogColor: daylight < 0.16 ? '#14282e' : dawn + dusk > 0.4 ? '#c59d88' : '#a8c9c9',
    skyTop: daylight < 0.16 ? '#111c31' : dawn + dusk > 0.4 ? '#41738b' : '#397c8d',
    skyHorizon: daylight < 0.16 ? '#243441' : dawn + dusk > 0.4 ? '#f0ad88' : '#9cc5c5'
  };
}
