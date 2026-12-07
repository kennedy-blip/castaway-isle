import { islandBiomeAt, islandHeightAt } from './noise.js';
import { boarDecision, fleeState } from './wildlifeAI.js';
import { updateBoid } from './boids.js';
import { CLAN_WORKSITES, ISLAND_CLANS } from './settlers.js';

export const FRESHWATER_PONDS = Object.freeze([
  Object.freeze({ id: 'veilwater-spring', name: 'Veilwater Spring', clanId: 'rainwood', x: -101, z: -134, radius: 12, waterRadius: 7.7, depth: 3.5, waterlineOffset: 0.12 }),
  Object.freeze({ id: 'hidden-lagoon-pool', name: 'Hidden Lagoon Pool', clanId: null, x: 138, z: 87, radius: 14, waterRadius: 9.1, depth: 3.8, waterlineOffset: 0.12 })
]);

export const FLOWER_PATCHES = Object.freeze([
  Object.freeze({ id: 'rainwood-herb-garden', name: 'Rainwood Herb Garden', x: -83, z: -122, radius: 3.7, color: '#edc76f' }),
  Object.freeze({ id: 'tideglass-dune-blooms', name: 'Tideglass Dune Blooms', x: 9, z: 225, radius: 3.2, color: '#e5a6a2' }),
  Object.freeze({ id: 'lagoon-meadow-blooms', name: 'Lagoon Meadow', x: 115, z: 76, radius: 3.8, color: '#d8b7e8' }),
  Object.freeze({ id: 'sunny-ridge-blooms', name: 'Sunny Ridge', x: 55, z: -157, radius: 3.5, color: '#e9e2a2' })
]);

export const ISLAND_ENDEMICS = Object.freeze([
  Object.freeze({
    id: 'veilwater-lantern-orchid', category: 'Plant', name: 'Veilwater lantern orchid',
    habitat: 'Shaded spring margins', rarity: 'Very rare', form: 'orchid', color: '#bc8be0', count: 4,
    centerX: -101, centerZ: -134, radius: 22, minHeight: 3, maxHeight: 35, maxSlope: 2.1,
    biomes: Object.freeze(['palm-jungle', 'hidden-lagoon'])
  }),
  Object.freeze({
    id: 'tideglass-salt-aster', category: 'Plant', name: 'Tideglass salt-aster',
    habitat: 'Salt-sprayed southern strand', rarity: 'Rare', form: 'salt-aster', color: '#e9c587', count: 6,
    centerX: 0, centerZ: 235, radius: 15, minHeight: 0.5, maxHeight: 12, maxSlope: 2.1,
    biomes: Object.freeze(['coral-beach', 'palm-jungle'])
  }),
  Object.freeze({
    id: 'caldera-cushion', category: 'Plant', name: 'Caldera cushion',
    habitat: 'Wind-sheltered volcanic ledges', rarity: 'Very rare', form: 'cushion', color: '#db8d67', count: 3,
    centerX: 8, centerZ: -5, radius: 78, minHeight: 32, maxHeight: 82, maxSlope: 3.1,
    biomes: Object.freeze(['highland-cliff', 'volcano-peak'])
  }),
  Object.freeze({
    id: 'veilwater-canopy-snail', category: 'Animal', name: 'Veilwater canopy snail',
    habitat: 'Moist leaf litter beside the spring', rarity: 'Very rare', behavior: 'Moves slowly through damp litter; its short range keeps the population tied to the spring grove.', count: 3,
    centerX: -101, centerZ: -134, radius: 22, minHeight: 3, maxHeight: 35, maxSlope: 2.2,
    biomes: Object.freeze(['palm-jungle', 'hidden-lagoon'])
  }),
  Object.freeze({
    id: 'satellite-blue-tail-skink', category: 'Animal', name: 'Satellite blue-tail skink',
    habitat: 'Warm rocks on the satellite islet', rarity: 'Rare', behavior: 'Basks in brief sun patches and retreats into fissures when approached.', count: 2,
    centerX: -323, centerZ: 38, radius: 17, minHeight: 1.2, maxHeight: 19, maxSlope: 2.5,
    biomes: Object.freeze(['palm-jungle', 'coral-beach'])
  })
]);

// Authored fictional endemics: their small ranges model isolation and habitat specialization, not real taxa.
export const SPECIES_HABITATS = Object.freeze([
  Object.freeze({ id: 'songbird', name: 'Canopy birds', habitat: 'Palm canopy', behavior: 'Fly between trees, perch, then take flight again.', count: 9, icon: '⌁' }),
  Object.freeze({ id: 'butterfly', name: 'Butterflies', habitat: 'Flower patches', behavior: 'Flutter in small loops around nectar plants.', count: 12, icon: '✧' }),
  Object.freeze({ id: 'gecko', name: 'Island geckos', habitat: 'Warm jungle rocks', behavior: 'Bask in sun and scurry when approached.', count: 6, icon: '⌁' }),
  Object.freeze({ id: 'islet-skink', name: 'Satellite blue-tail skink', habitat: 'Satellite-islet rock fissures', behavior: 'A short-range endemic that basks near the islet camp and retreats from people.', count: 2, icon: '⌁', endemic: true, rarity: 'Rare' }),
  Object.freeze({ id: 'tree-snail', name: 'Veilwater canopy snail', habitat: 'Damp spring-grove leaf litter', behavior: 'A very slow endemic grazer with a tiny range around the freshwater spring.', count: 3, icon: '◍', endemic: true, rarity: 'Very rare' }),
  Object.freeze({ id: 'duck', name: 'Pond ducks', habitat: 'Freshwater pools', behavior: 'Paddle between spring-fed pools and reed beds.', count: 4, icon: '◒' }),
  Object.freeze({ id: 'fish', name: 'Freshwater fish', habitat: 'Ponds and lagoon', behavior: 'School in the clear water below the surface.', count: 12, icon: '◉' }),
  Object.freeze({ id: 'chicken', name: 'Village poultry', habitat: 'Clan settlements', behavior: 'Peck around coops and camp edges.', count: 6, icon: '◌' }),
  Object.freeze({ id: 'boar', name: 'Wild boar', habitat: 'Ashwake forest edge', behavior: 'Forage along the hunting trails and flee from danger.', count: 4, icon: '♧' }),
  Object.freeze({ id: 'crab', name: 'Shore crabs', habitat: 'Tidal beach', behavior: 'Scuttle between wet sand and tide pools.', count: 5, icon: '◈' })
]);

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function actorRandom(actor) {
  let value = (actor.randomState + 0x6d2b79f5) >>> 0;
  actor.randomState = value;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

function defaultHeightAt(seed) { return (x, z) => islandHeightAt(x, z, seed); }

function isDryGround(x, z, heightAt, { minHeight = 1.1, maxHeight = 46, maxSlope = 1.65, seed = 41041 } = {}) {
  const height = Number(heightAt(x, z));
  if (!Number.isFinite(height) || height < minHeight || height > maxHeight) return null;
  const slope = Math.max(
    Math.abs(heightAt(x + 1, z) - height),
    Math.abs(heightAt(x - 1, z) - height),
    Math.abs(heightAt(x, z + 1) - height),
    Math.abs(heightAt(x, z - 1) - height)
  );
  if (!Number.isFinite(slope) || slope > maxSlope) return null;
  const biome = islandBiomeAt(x, z, seed);
  return { x, y: height, z, slope, biome };
}

function insidePond(x, z, ponds = FRESHWATER_PONDS, margin = 0) {
  return ponds.some((pond) => Math.hypot(x - pond.x, z - pond.z) < pond.radius + margin);
}

function sampleGround(random, heightAt, {
  centerX = 0, centerZ = 0, radius = 180, minHeight = 2.2, maxHeight = 33,
  maxSlope = 1.55, biomes = null, seed = 41041, ponds = FRESHWATER_PONDS, avoidPonds = true
} = {}) {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    const angle = random() * TAU;
    const distance = Math.sqrt(random()) * radius;
    const x = centerX + Math.cos(angle) * distance;
    const z = centerZ + Math.sin(angle) * distance;
    if (avoidPonds && insidePond(x, z, ponds, 1.5)) continue;
    const point = isDryGround(x, z, heightAt, { minHeight, maxHeight, maxSlope, seed });
    if (point && (!biomes || biomes.includes(point.biome))) return point;
  }
  return null;
}

export function isInsideFreshwaterPond(x, z, margin = 0) {
  return insidePond(x, z, FRESHWATER_PONDS, margin);
}

export function createFreshwaterPonds(seed = 41041, ponds = FRESHWATER_PONDS) {
  return ponds.map((pond) => ({
    ...pond,
    waterLevel: islandHeightAt(pond.x, pond.z, seed) - pond.depth * 0.76 + pond.waterlineOffset
  }));
}

/** Carve two shallow bowls into the rendered heightfield while leaving the global island model intact. */
export function carveFreshwaterBasins(geometry, { seed = 41041, ponds = FRESHWATER_PONDS } = {}) {
  const position = geometry?.attributes?.position;
  if (!position) return createFreshwaterPonds(seed, ponds);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    let displacement = 0;
    for (const pond of ponds) {
      const radial = Math.hypot(x - pond.x, z - pond.z) / pond.radius;
      if (radial >= 1) continue;
      const bowl = radial <= 0.62 ? 1 : 1 - smoothstep(0.62, 1, radial);
      displacement = Math.max(displacement, pond.depth * bowl);
    }
    if (displacement > 0) position.setY(index, position.getY(index) - displacement);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals?.();
  geometry.computeBoundingSphere?.();
  return createFreshwaterPonds(seed, ponds);
}

function nearestSafePoint(center, heightAt, seed, ponds) {
  const direct = isDryGround(center.x, center.z, heightAt, { minHeight: 1.1, maxHeight: 46, seed });
  if (direct && !insidePond(direct.x, direct.z, ponds, 2)) return direct;
  for (let radius = 1.5; radius <= 14; radius += 1.5) {
    for (let step = 0; step < 24; step += 1) {
      const angle = step / 24 * TAU;
      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      if (insidePond(x, z, ponds, 2)) continue;
      const point = isDryGround(x, z, heightAt, { minHeight: 1.1, maxHeight: 46, seed });
      if (point) return point;
    }
  }
  return null;
}

export function createFlowerPatches({ seed = 41041, heightAt = defaultHeightAt(seed), ponds = FRESHWATER_PONDS } = {}) {
  const random = seededRandom(seed ^ 0x3c6ef372);
  return FLOWER_PATCHES.map((patch, patchIndex) => {
    const center = nearestSafePoint(patch, heightAt, seed, ponds);
    if (!center) return { ...patch, flowers: [] };
    const flowers = [];
    for (let flowerIndex = 0; flowerIndex < 15; flowerIndex += 1) {
      let point = null;
      for (let attempt = 0; attempt < 14 && !point; attempt += 1) {
        const angle = random() * TAU;
        const distance = Math.sqrt(random()) * patch.radius;
        const x = center.x + Math.cos(angle) * distance;
        const z = center.z + Math.sin(angle) * distance;
        if (insidePond(x, z, ponds, 1)) continue;
        point = isDryGround(x, z, heightAt, { minHeight: 1.1, maxHeight: 46, maxSlope: 1.8, seed });
      }
      if (point) flowers.push({ ...point, color: patch.color, phase: random() * TAU, scale: 0.72 + random() * 0.58, index: flowerIndex });
    }
    return { ...patch, x: center.x, y: center.y, z: center.z, patchIndex, flowers };
  });
}

export function createEndemicPlantPopulation({
  seed = 41041,
  heightAt = defaultHeightAt(seed),
  ponds = FRESHWATER_PONDS
} = {}) {
  const random = seededRandom(seed ^ 0x85ebca6b);
  const plants = [];
  for (const species of ISLAND_ENDEMICS.filter((entry) => entry.category === 'Plant')) {
    for (let index = 0; index < species.count; index += 1) {
      let point = null;
      for (let attempt = 0; attempt < 72 && !point; attempt += 1) {
        const candidate = sampleGround(random, heightAt, {
          centerX: species.centerX,
          centerZ: species.centerZ,
          radius: species.radius,
          minHeight: species.minHeight,
          maxHeight: species.maxHeight,
          maxSlope: species.maxSlope,
          biomes: species.biomes,
          seed,
          ponds,
          avoidPonds: true
        });
        if (!candidate || plants.some((plant) => Math.hypot(plant.x - candidate.x, plant.z - candidate.z) < 1.15)) continue;
        point = candidate;
      }
      if (!point) continue;
      plants.push({
        id: `${species.id}-${index + 1}`,
        speciesId: species.id,
        name: species.name,
        form: species.form,
        habitat: species.habitat,
        rarity: species.rarity,
        color: species.color,
        x: point.x,
        y: point.y,
        z: point.z,
        slope: point.slope,
        biome: point.biome,
        phase: random() * TAU,
        scale: 0.78 + random() * 0.42
      });
    }
  }
  return plants;
}

function makeAnimal(random, species, properties = {}) {
  const phase = random() * TAU;
  return {
    id: `${species}-${Math.floor(random() * 0xffffff).toString(16).padStart(6, '0')}`,
    species,
    phase,
    yaw: random() * TAU,
    randomState: Math.floor(random() * 0xffffffff) >>> 0,
    ...properties
  };
}

function validPerches(trees, heightAt) {
  return trees.filter((tree) => {
    const height = Number(heightAt(tree.x, tree.z));
    return Number.isFinite(height) && height > 5 && height < 39 && !insidePond(tree.x, tree.z, FRESHWATER_PONDS, 1);
  });
}

function makeGroundAnimal(random, species, heightAt, options, properties = {}) {
  const point = sampleGround(random, heightAt, options);
  if (!point) return null;
  return makeAnimal(random, species, {
    x: point.x,
    y: point.y + (properties.bodyOffset ?? 0.18),
    z: point.z,
    homeX: point.x,
    homeZ: point.z,
    targetX: point.x,
    targetZ: point.z,
    timer: random() * 4,
    speed: properties.speed ?? 0.8,
    wanderRadius: properties.wanderRadius ?? 3,
    bodyOffset: properties.bodyOffset ?? 0.18,
    scaredRadius: properties.scaredRadius ?? 4,
    ...properties
  });
}

export function createHabitatPopulation({
  seed = 41041,
  heightAt = defaultHeightAt(seed),
  trees = [],
  ponds = null,
  flowerPatches = null,
  clans = ISLAND_CLANS,
  worksites = CLAN_WORKSITES
} = {}) {
  const random = seededRandom(seed ^ 0x9e3779b9);
  const freshwater = ponds || createFreshwaterPonds(seed);
  const flowers = flowerPatches || createFlowerPatches({ seed, heightAt, ponds: freshwater });
  const endemicPlants = createEndemicPlantPopulation({ seed, heightAt, ponds: freshwater });
  const flowerSites = flowers.filter((patch) => patch.flowers?.length);
  const animals = [];
  const push = (animal) => { if (animal) animals.push(animal); };
  const perches = validPerches(trees, heightAt);

  if (perches.length) {
    for (let index = 0; index < 9; index += 1) {
      const treeIndex = Math.floor(random() * perches.length);
      const targetTreeIndex = (treeIndex + 1 + Math.floor(random() * Math.max(1, perches.length - 1))) % perches.length;
      const tree = perches[treeIndex];
      const target = perches[targetTreeIndex];
      const perched = index % 3 !== 0;
      push(makeAnimal(random, 'songbird', {
        x: tree.x,
        y: tree.y + (tree.height || 8.1 * tree.scale) * 0.88,
        z: tree.z,
        treeIndex,
        targetTreeIndex,
        targetX: target.x,
        targetY: target.y + (target.height || 8.1 * target.scale) * 0.88,
        targetZ: target.z,
        mode: perched ? 'perched' : 'flying',
        timer: 2 + random() * 8,
        vx: (random() - 0.5) * 1.4,
        vz: (random() - 0.5) * 1.4,
        size: 0.58 + random() * 0.16,
        bodyColor: random() > 0.5 ? '#83a89b' : '#8da6b2',
        wingColor: '#527c74',
        activeRadius: 190
      }));
    }
  }

  for (const patch of flowerSites) {
    for (let index = 0; index < 3; index += 1) {
      push(makeAnimal(random, 'butterfly', {
        x: patch.x,
        y: patch.y + 0.75 + random() * 0.7,
        z: patch.z,
        homeX: patch.x,
        homeZ: patch.z,
        flowerPatchId: patch.id,
        roamRadius: Math.min(2.3, patch.radius * 0.64),
        size: 0.42 + random() * 0.12,
        bodyColor: '#3d4d3e',
        wingColor: index % 2 ? '#e8ae62' : patch.color,
        activeRadius: 62
      }));
    }
  }

  for (let index = 0; index < 6; index += 1) {
    push(makeGroundAnimal(random, 'gecko', heightAt, {
      radius: 190, minHeight: 4, maxHeight: 31, maxSlope: 1.8,
      biomes: ['palm-jungle', 'hidden-lagoon'], seed, ponds: freshwater
    }, {
      speed: 0.72, wanderRadius: 2.5, scaredRadius: 3.6, bodyOffset: 0.16,
      size: 0.62 + random() * 0.2,
      bodyColor: index % 2 ? '#7b9a58' : '#9a9b60',
      activeRadius: 70
    }));
  }

  const snailSpecies = ISLAND_ENDEMICS.find((species) => species.id === 'veilwater-canopy-snail');
  for (let index = 0; index < snailSpecies.count; index += 1) {
    push(makeGroundAnimal(random, 'tree-snail', heightAt, {
      centerX: snailSpecies.centerX,
      centerZ: snailSpecies.centerZ,
      radius: snailSpecies.radius,
      minHeight: snailSpecies.minHeight,
      maxHeight: snailSpecies.maxHeight,
      maxSlope: snailSpecies.maxSlope,
      biomes: snailSpecies.biomes,
      seed,
      ponds: freshwater
    }, {
      speed: 0.075,
      wanderRadius: 0.72,
      scaredRadius: 0.55,
      bodyOffset: 0.08,
      size: 0.34 + random() * 0.08,
      bodyColor: '#a7b47b',
      shellColor: index % 2 ? '#8e7658' : '#a2865f',
      activeRadius: 48,
      rangeCenterX: snailSpecies.centerX,
      rangeCenterZ: snailSpecies.centerZ,
      rangeRadius: snailSpecies.radius,
      endemic: true,
      rarity: 'Very rare'
    }));
  }

  const skinkSpecies = ISLAND_ENDEMICS.find((species) => species.id === 'satellite-blue-tail-skink');
  for (let index = 0; index < skinkSpecies.count; index += 1) {
    push(makeGroundAnimal(random, 'islet-skink', heightAt, {
      centerX: skinkSpecies.centerX,
      centerZ: skinkSpecies.centerZ,
      radius: skinkSpecies.radius,
      minHeight: skinkSpecies.minHeight,
      maxHeight: skinkSpecies.maxHeight,
      maxSlope: skinkSpecies.maxSlope,
      biomes: skinkSpecies.biomes,
      seed,
      ponds: freshwater
    }, {
      speed: 0.88,
      wanderRadius: 2.4,
      scaredRadius: 4,
      bodyOffset: 0.14,
      size: 0.62 + random() * 0.13,
      bodyColor: '#759365',
      activeRadius: 72,
      rangeCenterX: skinkSpecies.centerX,
      rangeCenterZ: skinkSpecies.centerZ,
      rangeRadius: skinkSpecies.radius,
      endemic: true,
      rarity: 'Rare'
    }));
  }

  for (const pond of freshwater) {
    for (let index = 0; index < 2; index += 1) {
      const angle = random() * TAU;
      const distance = random() * pond.waterRadius * 0.48;
      push(makeAnimal(random, 'duck', {
        x: pond.x + Math.cos(angle) * distance,
        y: pond.waterLevel + 0.2,
        z: pond.z + Math.sin(angle) * distance,
        pondId: pond.id,
        phase: angle,
        size: 0.72 + random() * 0.1,
        bodyColor: index % 2 ? '#e8dfc6' : '#c7b68f',
        wingColor: '#a89878',
        headColor: '#d7b65f',
        beakColor: '#db9850',
        activeRadius: 125
      }));
    }
    for (let index = 0; index < 6; index += 1) {
      const angle = random() * TAU;
      const distance = random() * pond.waterRadius * 0.68;
      push(makeAnimal(random, 'fish', {
        x: pond.x + Math.cos(angle) * distance,
        y: pond.waterLevel - 0.48 - random() * 0.38,
        z: pond.z + Math.sin(angle) * distance,
        pondId: pond.id,
        phase: angle,
        size: 0.36 + random() * 0.18,
        bodyColor: index % 2 ? '#80b9a6' : '#d7bb78',
        activeRadius: 125
      }));
    }
  }

  for (const clan of clans) {
    for (let index = 0; index < 2; index += 1) {
      const point = sampleGround(random, heightAt, {
        centerX: clan.home.x,
        centerZ: clan.home.z,
        radius: 10,
        minHeight: 1.5,
        maxHeight: 45,
        maxSlope: 1.8,
        seed,
        ponds: freshwater
      });
      if (!point) continue;
      push(makeAnimal(random, 'chicken', {
        x: point.x,
        y: point.y + 0.2,
        z: point.z,
        homeX: point.x,
        homeZ: point.z,
        targetX: point.x,
        targetZ: point.z,
        timer: random() * 5,
        wanderRadius: 4.2,
        speed: 0.72,
        scaredRadius: 4.2,
        clanId: clan.id,
        size: 0.78 + random() * 0.12,
        bodyColor: clan.id === 'ashwake' ? '#c78a57' : clan.id === 'rainwood' ? '#b49a70' : '#e5d0a1',
        wingColor: clan.id === 'rainwood' ? '#866548' : '#98704b',
        headColor: '#e3c693',
        beakColor: '#d89a45',
        activeRadius: 110
      }));
    }
  }

  const huntSite = worksites.find((worksite) => worksite.id === 'ashwake-watch') || { x: -190, z: -108 };
  for (let index = 0; index < 4; index += 1) {
    push(makeGroundAnimal(random, 'boar', heightAt, {
      centerX: huntSite.x,
      centerZ: huntSite.z,
      radius: 17,
      minHeight: 3,
      maxHeight: 31,
      maxSlope: 1.8,
      seed,
      biomes: ['palm-jungle', 'hidden-lagoon'],
      ponds: freshwater
    }, {
      speed: 1.12,
      wanderRadius: 8,
      scaredRadius: 9.5,
      bodyOffset: 0.32,
      size: 0.86 + random() * 0.18,
      bodyColor: index % 2 ? '#705943' : '#836448',
      headColor: '#90724f',
      activeRadius: 118
    }));
  }

  for (let index = 0; index < 5; index += 1) {
    let point = null;
    for (let attempt = 0; attempt < 260 && !point; attempt += 1) {
      const angle = random() * TAU;
      const radius = 214 + random() * 24;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (insidePond(x, z, freshwater, 2)) continue;
      const ground = isDryGround(x, z, heightAt, { minHeight: 0.5, maxHeight: 6.4, maxSlope: 1.8, seed });
      if (ground && ground.biome === 'coral-beach') point = ground;
    }
    if (!point) continue;
    push(makeAnimal(random, 'crab', {
      x: point.x,
      y: point.y + 0.11,
      z: point.z,
      homeX: point.x,
      homeZ: point.z,
      targetX: point.x,
      targetZ: point.z,
      timer: random() * 5,
      speed: 0.48,
      wanderRadius: 3.5,
      scaredRadius: 3,
      size: 0.52 + random() * 0.14,
      bodyColor: index % 2 ? '#c97d57' : '#d49969',
      activeRadius: 60
    }));
  }

  return { animals, flowers, plants: endemicPlants, ponds: freshwater, perches, elapsed: 0 };
}

function chooseGroundTarget(animal, heightAt, seed, ponds) {
  const random = () => actorRandom(animal);
  for (let attempt = 0; attempt < 28; attempt += 1) {
    const angle = random() * TAU;
    const distance = Math.sqrt(random()) * animal.wanderRadius;
    const x = animal.homeX + Math.cos(angle) * distance;
    const z = animal.homeZ + Math.sin(angle) * distance;
    if (Number.isFinite(animal.rangeRadius)
      && Math.hypot(x - animal.rangeCenterX, z - animal.rangeCenterZ) > animal.rangeRadius) continue;
    if (insidePond(x, z, ponds, 0.7)) continue;
    const point = isDryGround(x, z, heightAt, { minHeight: 0.55, maxHeight: 46, maxSlope: 1.9, seed });
    if (point) return point;
  }
  return { x: animal.homeX, z: animal.homeZ, y: heightAt(animal.homeX, animal.homeZ) };
}

function stepGroundAnimal(animal, dt, { heightAt, player, seed, ponds, peaceful }) {
  const distanceToPlayer = player ? Math.hypot(animal.x - player.x, animal.z - player.z) : Infinity;
  if (distanceToPlayer < animal.scaredRadius && !peaceful) {
    const flee = fleeState(animal, player, { fleeRadius: animal.scaredRadius, speed: animal.species === 'boar' ? 3.2 : 1.8 });
    if (flee.state === 'flee') {
      const scale = Math.min(dt, 0.08);
      const x = animal.x + flee.velocity.x * scale;
      const z = animal.z + flee.velocity.z * scale;
      const ground = isDryGround(x, z, heightAt, { minHeight: 0.55, maxHeight: 46, maxSlope: 2.2, seed });
      const inEndemicRange = !Number.isFinite(animal.rangeRadius)
        || Math.hypot(x - animal.rangeCenterX, z - animal.rangeCenterZ) <= animal.rangeRadius;
      if (ground && inEndemicRange && !insidePond(x, z, ponds, 0.5)) {
        animal.x = x;
        animal.y = ground.y + animal.bodyOffset;
        animal.z = z;
        animal.yaw = Math.atan2(flee.velocity.x, flee.velocity.z);
        animal.mode = 'fleeing';
        animal.timer = 0.5;
        return;
      }
    }
  }

  animal.timer -= dt;
  if (animal.timer <= 0) {
    const target = chooseGroundTarget(animal, heightAt, seed, ponds);
    animal.targetX = target.x;
    animal.targetZ = target.z;
    animal.timer = 1.6 + actorRandom(animal) * 4.8;
  }
  const dx = animal.targetX - animal.x;
  const dz = animal.targetZ - animal.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.18) {
    animal.mode = animal.species === 'chicken' ? 'pecking' : animal.species === 'boar' ? 'foraging' : animal.species === 'crab' ? 'scuttling' : 'basking';
    return;
  }
  const travel = Math.min(distance, animal.speed * dt);
  const x = animal.x + dx / distance * travel;
  const z = animal.z + dz / distance * travel;
  const ground = isDryGround(x, z, heightAt, { minHeight: 0.55, maxHeight: 46, maxSlope: 2.2, seed });
  if (!ground || insidePond(x, z, ponds, 0.5)) {
    animal.targetX = animal.homeX;
    animal.targetZ = animal.homeZ;
    animal.timer = 1.2;
    animal.mode = 'idle';
    return;
  }
  animal.x = x;
  animal.y = ground.y + animal.bodyOffset;
  animal.z = z;
  animal.yaw = Math.atan2(dx, dz);
  animal.mode = animal.species === 'crab' ? 'scuttling' : 'walking';
}

function stepBirds(animals, population, dt) {
  const birds = animals.filter((animal) => animal.species === 'songbird');
  const flying = birds.filter((bird) => bird.mode === 'flying');
  const snapshot = flying.map((bird) => ({ ...bird }));
  for (const bird of birds) {
    bird.timer -= dt;
    if (bird.mode === 'perched') {
      if (bird.timer <= 0 && population.perches.length > 1) {
        let targetIndex = Math.floor(actorRandom(bird) * population.perches.length);
        if (targetIndex === bird.treeIndex) targetIndex = (targetIndex + 1) % population.perches.length;
        const target = population.perches[targetIndex];
        bird.targetTreeIndex = targetIndex;
        bird.targetX = target.x;
        bird.targetY = target.y + (target.height || 8.1 * target.scale) * 0.88;
        bird.targetZ = target.z;
        bird.mode = 'flying';
        bird.timer = 7;
      }
      continue;
    }
    const dx = bird.targetX - bird.x;
    const dz = bird.targetZ - bird.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1.25) {
      const tree = population.perches[bird.targetTreeIndex];
      if (tree) {
        bird.x = tree.x;
        bird.y = tree.y + (tree.height || 8.1 * tree.scale) * 0.88;
        bird.z = tree.z;
        bird.treeIndex = bird.targetTreeIndex;
      }
      bird.mode = 'perched';
      bird.timer = 2.2 + actorRandom(bird) * 7.5;
      continue;
    }
    const neighbors = snapshot.filter((other) => other.id !== bird.id && Math.hypot(other.x - bird.x, other.z - bird.z) < 14);
    const flock = updateBoid(bird, neighbors, { separationRadius: 2.3, maxSpeed: 4.1, maxForce: 0.8 });
    const targetX = dx / Math.max(0.001, distance) * 4.1;
    const targetZ = dz / Math.max(0.001, distance) * 4.1;
    bird.vx = flock.vx * 0.36 + targetX * 0.64;
    bird.vz = flock.vz * 0.36 + targetZ * 0.64;
    bird.x += bird.vx * dt;
    bird.z += bird.vz * dt;
    bird.y += (bird.targetY - bird.y) * Math.min(1, dt * 1.05);
    bird.y += Math.sin(population.elapsed * 2.4 + bird.phase) * dt * 0.08;
    bird.yaw = Math.atan2(bird.vx, bird.vz);
  }
}

function stepButterflies(animals, population, time, heightAt) {
  const patches = new Map(population.flowers.map((patch) => [patch.id, patch]));
  for (const animal of animals) {
    if (animal.species !== 'butterfly') continue;
    const patch = patches.get(animal.flowerPatchId);
    if (!patch) continue;
    const angle = time * 0.72 + animal.phase;
    const x = patch.x + Math.cos(angle) * animal.roamRadius;
    const z = patch.z + Math.sin(angle * 0.83) * animal.roamRadius * 0.72;
    const directionX = -Math.sin(angle);
    const directionZ = Math.cos(angle * 0.83) * 0.83;
    animal.x = x;
    animal.z = z;
    animal.y = heightAt(x, z) + 0.68 + Math.sin(time * 2.7 + animal.phase) * 0.24;
    animal.yaw = Math.atan2(directionX, directionZ);
    animal.mode = 'fluttering';
  }
}

function stepPondAnimals(animals, population, time) {
  const pondById = new Map(population.ponds.map((pond) => [pond.id, pond]));
  for (const animal of animals) {
    if (animal.species !== 'duck' && animal.species !== 'fish') continue;
    const pond = pondById.get(animal.pondId);
    if (!pond) continue;
    const swimScale = animal.species === 'duck' ? 0.48 : 0.76;
    const speed = animal.species === 'duck' ? 0.32 : 0.75;
    const angle = time * speed + animal.phase;
    const radius = pond.waterRadius * swimScale * (0.48 + 0.16 * Math.sin(animal.phase * 1.7));
    animal.x = pond.x + Math.cos(angle) * radius;
    animal.z = pond.z + Math.sin(angle * 0.83) * radius * 0.68;
    animal.y = pond.waterLevel + (animal.species === 'duck' ? 0.2 + Math.sin(angle * 2) * 0.025 : -0.5 + Math.sin(angle * 1.6) * 0.12);
    animal.yaw = Math.atan2(-Math.sin(angle) * speed, Math.cos(angle * 0.83) * speed * 0.83);
    animal.mode = animal.species === 'duck' ? 'paddling' : 'schooling';
  }
}

function stepBoars(animals, dt, context) {
  const boars = animals.filter((animal) => animal.species === 'boar');
  for (const boar of boars) {
    const distance = context.player ? Math.hypot(boar.x - context.player.x, boar.z - context.player.z) : Infinity;
    const decision = boarDecision({ distance, alertTime: distance < 11 ? 2 : 0, peaceful: context.peaceful });
    boar.alert = decision.state === 'alert' || decision.state === 'charge';
    stepGroundAnimal(boar, dt, context);
    if (boar.alert && boar.mode !== 'fleeing') boar.mode = decision.state === 'charge' ? 'startled' : 'alert';
  }
}

/** Advances only light, habitat-scale actors; large populations remain visual and local to their habitat patches. */
export function advanceHabitatPopulation(population, dt, {
  time = population?.elapsed || 0,
  player = null,
  heightAt = defaultHeightAt(41041),
  seed = 41041,
  peaceful = false
} = {}) {
  if (!population) return population;
  const step = clamp(Number(dt) || 0, 0, 0.1);
  if (!step) return population;
  population.elapsed += step;
  const context = { player, heightAt, seed, ponds: population.ponds, peaceful };
  stepBirds(population.animals, population, step);
  stepButterflies(population.animals, population, time, heightAt);
  stepPondAnimals(population.animals, population, time);
  for (const animal of population.animals) {
    if (['chicken', 'gecko', 'islet-skink', 'tree-snail', 'crab'].includes(animal.species)) stepGroundAnimal(animal, step, context);
  }
  stepBoars(population.animals, step, context);
  return population;
}
