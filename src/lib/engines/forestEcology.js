import { normalizeSeed, xoshiro128ss } from './islandWorldgen.js';

export const SEASONAL_TREE_SPECIES = Object.freeze(['miombo', 'acacia', 'wild-fig', 'baobab']);
export const FOREST_SEASONS = Object.freeze(['wet-flush', 'late-wet', 'dry-transition', 'dry-season']);
export const DAYS_PER_FOREST_SEASON = 21;
export const FOREST_YEAR_DAYS = DAYS_PER_FOREST_SEASON * FOREST_SEASONS.length;

const CANOPY_PALETTES = Object.freeze({
  miombo: Object.freeze({ 'wet-flush': '#a0c775', 'late-wet': '#4e7c45', 'dry-transition': '#c8703c', 'dry-season': '#8e6846' }),
  acacia: Object.freeze({ 'wet-flush': '#a6c66c', 'late-wet': '#638548', 'dry-transition': '#d0ad4a', 'dry-season': '#9b8550' }),
  'wild-fig': Object.freeze({ 'wet-flush': '#91b967', 'late-wet': '#39744a', 'dry-transition': '#597d4a', 'dry-season': '#4d7147' }),
  baobab: Object.freeze({ 'wet-flush': '#8fb866', 'late-wet': '#547945', 'dry-transition': '#b7773b', 'dry-season': '#756247' })
});

const DRY_COVERAGE = Object.freeze({ miombo: 0.36, acacia: 0.48, 'wild-fig': 0.92, baobab: 0.08 });
const FLUSH_COVERAGE = Object.freeze({ miombo: 0.8, acacia: 0.76, 'wild-fig': 1, baobab: 0.82 });
const TRANSITION_COVERAGE = Object.freeze({ miombo: 0.7, acacia: 0.64, 'wild-fig': 0.98, baobab: 0.42 });
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** The authored island year advances through four compressed wet/dry foliage phases. */
export function forestSeasonForDay(day = 1) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1));
  const seasonIndex = Math.floor(((normalizedDay - 1) % FOREST_YEAR_DAYS) / DAYS_PER_FOREST_SEASON);
  return FOREST_SEASONS[seasonIndex];
}

export function treeCanopyProfile(species, season = 'late-wet') {
  if (species === 'palm') return { color: '#39734b', coverage: 1, deciduous: false };
  const kind = CANOPY_PALETTES[species] ? species : 'miombo';
  const phase = FOREST_SEASONS.includes(season) ? season : 'late-wet';
  const coverage = phase === 'dry-season'
    ? DRY_COVERAGE[kind]
    : phase === 'wet-flush'
      ? FLUSH_COVERAGE[kind]
      : phase === 'dry-transition'
        ? TRANSITION_COVERAGE[kind]
        : 1;
  return { color: CANOPY_PALETTES[kind][phase], coverage, deciduous: kind !== 'wild-fig' };
}

function chooseSpecies(random, height) {
  // Coconut-like palms favor the coasts, with a few in the lower uplands.
  const palmChance = height < 13 ? 0.72 : height < 22 ? 0.38 : height < 34 ? 0.13 : 0.04;
  if (random.next() < palmChance) return 'palm';
  const choice = random.next();
  if (choice < 0.31) return 'miombo';
  if (choice < 0.57) return 'acacia';
  if (choice < 0.82) return 'wild-fig';
  return 'baobab';
}

function inZone(x, z, zones) {
  return zones.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius);
}

/**
 * Deterministic mixed tropical woodland placements. Palms favor low coasts;
 * miombo-like upland trees, acacias, wild figs, and baobabs share the groves.
 */
export function generateForestLayout({
  seed = 41041,
  heightAt = () => 10,
  isWater = () => false,
  count = 520,
  clearings = [],
  zones = [
    { x: 0, z: 205, radius: 14 },
    { x: -73, z: -103, radius: 13 },
    { x: -188, z: -116, radius: 14 },
    { x: 0, z: 235, radius: 11 },
    { x: -69, z: -91, radius: 9 }
  ]
} = {}) {
  const random = xoshiro128ss(normalizeSeed(seed) ^ 0x6d2b79f5);
  const trees = [];
  const target = Math.max(0, Math.floor(Number(count) || 0));
  const attemptLimit = Math.max(target * 70, 2000);
  for (let attempt = 0; attempt < attemptLimit && trees.length < target; attempt += 1) {
    const angle = random.next() * Math.PI * 2;
    const radius = 22 + Math.sqrt(random.next()) * 210;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = Number(heightAt(x, z));
    if (!Number.isFinite(y) || y < 5.5 || y > 53 || isWater(x, z, 1.2) || inZone(x, z, zones) || inZone(x, z, clearings)) continue;
    if (random.next() < 0.18) continue;
    const species = chooseSpecies(random, y);
    const scale = 0.76 + random.next() * 0.66;
    const height = species === 'palm' ? 8.6
      : species === 'baobab' ? 6.5
        : species === 'acacia' ? 8.5
          : species === 'wild-fig' ? 9.1
            : 8.0;
    const radiusBySpecies = species === 'palm' ? 0.56
      : species === 'baobab' ? 0.84
        : species === 'acacia' ? 0.48
          : species === 'wild-fig' ? 0.72
            : 0.58;
    trees.push({
      id: `tree-${trees.length}`,
      species,
      x,
      y,
      z,
      yaw: random.next() * Math.PI * 2,
      scale,
      height: height * scale,
      radius: radiusBySpecies * scale,
      phase: random.next() * Math.PI * 2
    });
  }
  return trees;
}
