import { tideRate } from './tides.js';

export function magneticHeading(trueHeading, declination = -4.2) { return ((trueHeading + declination) % 360 + 360) % 360; }

export function deadReckon(track, speed, headingDegrees, hours) {
  const radians = headingDegrees * Math.PI / 180;
  const distance = speed * hours;
  const point = { x: Math.sin(radians) * distance, z: Math.cos(radians) * distance };
  const error = (track.length + 1) * 0.035 * distance;
  return { ...track, distance: (track.distance || 0) + distance, x: (track.x || 0) + point.x, z: (track.z || 0) + point.z, error: (track.error || 0) + error, heading: headingDegrees };
}

export function currentAt(x, z, hour, base = { x: 0.2, z: 0.35 }) {
  const stream = tideRate(hour) * Math.max(0, Math.min(1, (Math.hypot(x, z) - 180) / 200));
  const angle = Math.atan2(z, x) + Math.PI / 2;
  return { x: base.x + Math.cos(angle) * stream * 1.8, z: base.z + Math.sin(angle) * stream * 1.8 };
}

export function poleStarLatitude(altitudeDegrees) { return Math.max(-90, Math.min(90, altitudeDegrees)); }
