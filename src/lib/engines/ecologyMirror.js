export const ECOLOGY_SPECIES = Object.freeze({
  fish: { population: 180, capacity: 360, growth: 0.022, predation: 0.00045, predatorResponse: 0.00018, death: 0.12 },
  crab: { population: 86, capacity: 150, growth: 0.018, predation: 0.00018, predatorResponse: 0.00012, death: 0.1 },
  boar: { population: 28, capacity: 48, growth: 0.012, predation: 0.00008, predatorResponse: 0.00014, death: 0.07 },
  bird: { population: 72, capacity: 130, growth: 0.016, predation: 0.00012, predatorResponse: 0.0001, death: 0.08 },
  shark: { population: 8, capacity: 20, growth: 0.009, predation: 0.00003, predatorResponse: 0.00024, death: 0.055 }
});

export function simulateEcology(state = {}, days = 1, harvest = {}) {
  const next = {};
  for (const [name, config] of Object.entries(ECOLOGY_SPECIES)) {
    let population = Math.max(0, Number(state[name] ?? config.population));
    const predator = name === 'fish' ? (state.shark ?? ECOLOGY_SPECIES.shark.population) : name === 'crab' ? (state.bird ?? ECOLOGY_SPECIES.bird.population) : name === 'bird' ? (state.boar ?? ECOLOGY_SPECIES.boar.population) : 0;
    const prey = name === 'shark' ? (state.fish ?? ECOLOGY_SPECIES.fish.population) : 0;
    for (let day = 0; day < Math.max(1, Math.floor(days)); day += 1) {
      const growth = config.growth * population * (1 - population / config.capacity);
      const predation = config.predation * population * predator;
      const predationGain = config.predatorResponse * prey * population;
      population = Math.max(0, population + growth - predation + predationGain - config.death * (predator ? 0.01 : 0));
      population = Math.max(0, population - Math.max(0, harvest[name] || 0));
    }
    next[name] = Math.round(population * 1000) / 1000;
  }
  const plantBase = Math.max(0, Number(state.plants ?? 0.75));
  next.plants = Math.round(Math.max(0, Math.min(1, plantBase + 0.045 * plantBase * (1 - plantBase) * days - (harvest.plants || 0) * 0.025)) * 1000) / 1000;
  next.day = (state.day || 1) + Math.max(1, Math.floor(days));
  return next;
}

export function expeditionForecast(ecology, days = 7) {
  const end = simulateEcology(ecology, days);
  return Object.fromEntries(Object.keys(ECOLOGY_SPECIES).map((species) => [species, { current: ecology[species] ?? ECOLOGY_SPECIES[species].population, forecast: end[species], trend: end[species] >= (ecology[species] ?? ECOLOGY_SPECIES[species].population) ? 'recovering' : 'declining' }]));
}
