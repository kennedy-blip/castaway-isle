export const FIRE_BURN_RATE_KG_HOUR = 0.9;

export function igniteFire(fire, method = 'bow-drill', { hasTinder = false, hasKindling = false, hasFuel = false, sunlight = 0.7 } = {}) {
  if (fire.lit) return { ok: false, reason: 'The fire is already lit.' };
  if (method === 'lens' && sunlight < 0.62) return { ok: false, reason: 'The sun is too low to focus with a lens.' };
  if (!hasTinder || !hasKindling || !hasFuel) return { ok: false, reason: 'Gather tinder, kindling and fuel before you try to light a fire.' };
  return { ok: true, fire: { ...fire, lit: true, embers: 1, temperature: 285, fuelKg: fire.fuelKg + 0.35, smoke: 0.18, ignition: method } };
}

export function addFireFuel(fire, { kilograms = 0.6, green = false } = {}) {
  return { ...fire, fuelKg: fire.fuelKg + kilograms, greenFuelKg: fire.greenFuelKg + (green ? kilograms : 0), embers: Math.max(fire.embers, fire.lit ? 0.55 : 0) };
}

export function updateFire(fire, dt, { wind = 3, rain = 0, sheltered = false } = {}) {
  if (!fire.lit) return { ...fire, temperature: 20, smoke: Math.max(0, fire.smoke - dt * 0.08), embers: Math.max(0, fire.embers - dt * 0.02) };
  const burnKg = FIRE_BURN_RATE_KG_HOUR * (1 + 0.6 * wind / 10) * dt / 3600;
  const extinguished = rain > 0.56 && !sheltered;
  const fuelKg = Math.max(0, fire.fuelKg - burnKg);
  const lit = !extinguished && fuelKg > 0.01;
  const fuelMoisture = fire.greenFuelKg > 0 ? Math.min(1, fire.greenFuelKg / Math.max(fire.fuelKg, 0.15)) : 0;
  const smoke = lit ? Math.min(1, 0.14 + fuelMoisture * 0.78 + wind * 0.006) : Math.max(0, fire.smoke - dt * 0.22);
  return { ...fire, lit, fuelKg, temperature: lit ? Math.max(90, Math.min(850, 300 + fuelKg * 330 - wind * 2)) : 20, smoke, embers: lit ? Math.min(1, fire.embers + dt * 0.012) : Math.max(0, fire.embers - dt * 0.025) };
}

export function heatAtDistance(powerWatts, distance) {
  return Math.max(0, Math.min(950, powerWatts / (4 * Math.PI * Math.max(1, distance * distance))));
}

export function distressSmokeStrength(fire) {
  return Math.max(0, Math.min(1, fire.greenFuelKg * 0.55 + fire.smoke * 0.2));
}
