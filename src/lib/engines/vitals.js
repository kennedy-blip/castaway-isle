export const ASSIST_PRESETS = Object.freeze({
  calm: { label: 'Calm Shores', hungerScale: 0, thirstScale: 0, wildlifeAggression: 0, dayLengthMinutes: 36, freeBuild: true, markers: true, hardcore: false },
  castaway: { label: 'Castaway', hungerScale: 1, thirstScale: 1, wildlifeAggression: 0.72, dayLengthMinutes: 24, freeBuild: false, markers: true, hardcore: false },
  hardcore: { label: 'Hardcore Pro Sim', hungerScale: 1.18, thirstScale: 1.28, wildlifeAggression: 1.2, dayLengthMinutes: 24, freeBuild: false, markers: false, hardcore: true }
});

export const MET = Object.freeze({ walk: 3.5, sprint: 8, swim: 7, chop: 6.5, rest: 1 });

export function caloriesPerMinute(activity = 'rest', weightKg = 70) {
  return (MET[activity] || MET.rest) * weightKg * 0.0167;
}

export function advanceVitals(vitals, dt, { activity = 'rest', temperature = 27, sprintFraction = 0, preset = 'castaway', fed = false, hydrated = false } = {}) {
  const profile = ASSIST_PRESETS[preset] || ASSIST_PRESETS.castaway;
  const metabolic = Math.max(1, caloriesPerMinute(activity));
  // The island clock runs at one in-game minute per real second (24 minutes per day).
  const foodLoss = profile.hungerScale * metabolic / 2500 * 100 * dt;
  const hydrationLitersDay = 1 * (1 + 0.08 * Math.max(0, temperature - 25) + 0.4 * sprintFraction);
  const waterLoss = profile.thirstScale * hydrationLitersDay / 1440 / 2.2 * 100 * dt;
  const food = Math.max(0, Math.min(100, vitals.food - foodLoss + (fed ? 8 : 0)));
  const water = Math.max(0, Math.min(100, vitals.water - waterLoss + (hydrated ? 22 : 0)));
  const energy = Math.max(0, Math.min(100, vitals.energy + (activity === 'rest' ? 0.09 * dt : -metabolic / 2500 * 100 * dt * 0.28)));
  const damage = profile.hungerScale === 0 || profile.thirstScale === 0 ? 0 : (food <= 0 ? 0.35 : 0) + (water <= 0 ? 0.65 : 0);
  const regeneration = food > 20 && water > 20 && activity === 'rest' ? 0.018 : 0;
  const health = Math.max(0, Math.min(100, vitals.health - damage * dt + regeneration * dt));
  return { health, food, water, energy };
}

export function getStatus(value) {
  if (value < 10) return 'critical';
  if (value < 25) return 'low';
  if (value < 55) return 'worn';
  return 'stable';
}
