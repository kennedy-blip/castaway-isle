const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export function solarPosition(hour, dayOfYear = 41, latitude = -12) {
  const declination = 23.44 * Math.sin(TAU * (dayOfYear - 81) / 365) * DEG;
  const hourAngle = 15 * (hour - 12) * DEG;
  const latitudeRad = latitude * DEG;
  const sinElevation = Math.sin(latitudeRad) * Math.sin(declination) + Math.cos(latitudeRad) * Math.cos(declination) * Math.cos(hourAngle);
  const elevation = Math.asin(Math.max(-1, Math.min(1, sinElevation)));
  const azimuth = Math.atan2(-Math.sin(hourAngle), Math.tan(declination) * Math.cos(latitudeRad) - Math.sin(latitudeRad) * Math.cos(hourAngle));
  return { elevation, azimuth, elevationDegrees: elevation / DEG, azimuthDegrees: (azimuth / DEG + 360) % 360 };
}

export function daylightAt(hour, dayOfYear = 41, latitude = -12) {
  const sun = solarPosition(hour, dayOfYear, latitude);
  return Math.max(0, Math.min(1, (sun.elevationDegrees + 7) / 45));
}

export function formatIslandTime(hour) {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const minutes = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
