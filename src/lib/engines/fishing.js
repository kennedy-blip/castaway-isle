export function createFishingState(seed = 41) {
  return { cast: false, bite: false, tension: 0, lineLimit: 1, timer: 0, biteDelay: 0, willBite: false, fishPull: 0, catchProgress: 0, seed: seed >>> 0, species: 'reef snapper', castDistance: 0, landed: false, noBite: false };
}

export function castLine(state, distance = 18, conditions = {}) {
  const seed = (state.seed * 1664525 + 1013904223) >>> 0;
  const chance = fishBiteChance({ hour: conditions.hour ?? 12, tide: conditions.tide ?? 0 });
  const willBite = seed / 0x100000000 < chance;
  const biteDelay = 2.2 + (seed % 600) / 600 * 5.8;
  return { ...state, cast: true, bite: false, tension: 0, timer: 0, biteDelay, willBite, fishPull: 0, catchProgress: 0, seed, species: seed % 3 === 0 ? 'silver jack' : seed % 3 === 1 ? 'reef snapper' : 'blue parrotfish', castDistance: Math.max(4, Math.min(46, distance)), landed: false, noBite: false, snapped: false };
}

export function updateFishing(state, dt, { timeOfDay = 12, tide = 0, skill = 0.35, reeling = false } = {}) {
  if (!state.cast || state.landed) return state;
  let next = { ...state, timer: state.timer + dt };
  if (!next.bite && next.timer >= (next.biteDelay || 2.2 + (next.seed % 600) / 600 * 5.8)) {
    if (next.willBite) next.bite = true;
    else return { ...next, cast: false, noBite: true };
  }
  if (!next.bite) return next;
  const phase = next.timer * 3.5 + (next.seed % 17);
  next.fishPull = 0.42 + Math.abs(Math.sin(phase)) * 0.58;
  next.tension = reeling ? Math.min(1.4, next.tension + dt * (0.52 + next.fishPull * 0.75)) : Math.max(0.05, next.tension - dt * 0.34);
  if (next.tension > 0.82) next.catchProgress = Math.max(0, next.catchProgress - dt * 0.25);
  else if (reeling) next.catchProgress = Math.min(1, next.catchProgress + dt * (0.12 + skill * 0.2));
  if (next.tension >= 1 && next.timer > 0.6) return { ...next, cast: false, bite: false, snapped: true };
  if (next.catchProgress >= 1) return { ...next, cast: false, landed: true, bite: false };
  return next;
}

export function fishBiteChance({ hour = 12, tide = 0, species = 'reef snapper' } = {}) {
  const normalizedHour = ((Number(hour) % 24) + 24) % 24;
  const distanceTo = (target) => {
    const difference = Math.abs(normalizedHour - target);
    return Math.min(difference, 24 - difference);
  };
  const dawnActivity = Math.max(0, 1 - distanceTo(6) / 5);
  const duskActivity = Math.max(0, 1 - distanceTo(18) / 5);
  const light = Math.max(dawnActivity, duskActivity);
  return Math.max(0.08, Math.min(0.92, 0.22 + light * 0.34 + Math.abs(tide) * 0.18 + (species === 'reef snapper' ? 0.12 : 0)));
}
