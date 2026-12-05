import { islandHeightAt } from './noise.js';
import { normalizeSeed, xoshiro128ss } from './islandWorldgen.js';

export const SETTLER_GROUND_CLEARANCE = 1.05;
export const SETTLER_MAX_SLOPE = 1.7;
export const SETTLER_FOOT_OFFSET = 0.025;

export const ISLAND_CLANS = Object.freeze([
  Object.freeze({
    id: 'tideglass', name: 'Tideglass Kin', badge: 'T', color: '#67c8bd', accent: '#f0ca8d',
    homeName: 'Shellstrand', home: Object.freeze({ x: 0, z: 205 }), roamRadius: 40,
    lore: 'Tide readers who keep safe reef crossings and remember the old channels.'
  }),
  Object.freeze({
    id: 'rainwood', name: 'Rainwood Circle', badge: 'R', color: '#9fbd78', accent: '#e6c88b',
    homeName: 'Veilwater Falls', home: Object.freeze({ x: -73, z: -103 }), roamRadius: 48,
    lore: 'Rain catchers and herb keepers who share freshwater paths through the western grove.'
  }),
  Object.freeze({
    id: 'ashwake', name: 'Ashwake Wardens', badge: 'A', color: '#dc9368', accent: '#e6c58d',
    homeName: 'Beacon Reach', home: Object.freeze({ x: -188, z: -116 }), roamRadius: 38,
    lore: 'Keepers of the broken beacon, carrying ember stories between the cliffs and shore.'
  })
]);

export const ISLAND_SETTLERS = Object.freeze([
  Object.freeze({
    id: 'bahati-tideglass', name: 'Mzee Bahati', clanId: 'tideglass', title: 'Elder wayfinder', elder: true,
    offset: Object.freeze([-6, -2]), speed: 0.56, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#b7d1c5', legTint: '#83938a', capeTint: '#d0bd94', hatTint: '#cbb780',
    greeting: 'When the reef turns silver, follow the quiet water, not the gulls.'
  }),
  Object.freeze({
    id: 'kito-tideglass', name: 'Kito', clanId: 'tideglass', title: 'Reef scout', elder: false,
    offset: Object.freeze([4, 0]), speed: 0.86, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#8dc8b5', legTint: '#668579', capeTint: '#64b8aa', hatTint: '#b99062',
    greeting: 'The reef pools are generous at low tide. I can show you the safe stones.'
  }),
  Object.freeze({
    id: 'zuri-tideglass', name: 'Zuri', clanId: 'tideglass', title: 'Shell carver', elder: false,
    offset: Object.freeze([0, 6]), speed: 0.74, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#ddbd9b', legTint: '#716c60', capeTint: '#7abdb4', hatTint: '#d2a76d',
    greeting: 'Every shell keeps a different tide-song. Listen before you trade it away.'
  }),
  Object.freeze({
    id: 'nuru-rainwood', name: 'Mzee Nuru', clanId: 'rainwood', title: 'Elder rainkeeper', elder: true,
    offset: Object.freeze([-4, 2]), speed: 0.52, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#b4c6a0', legTint: '#75866b', capeTint: '#c5c39a', hatTint: '#c2b88e',
    greeting: 'Water remembers every footstep. Take only what the spring can replace.'
  }),
  Object.freeze({
    id: 'pendo-rainwood', name: 'Pendo', clanId: 'rainwood', title: 'Rain catcher', elder: false,
    offset: Object.freeze([3, -4]), speed: 0.82, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#a4c78c', legTint: '#5c7257', capeTint: '#83a968', hatTint: '#d2ad73',
    greeting: 'The leaves turn their pale side before the afternoon rain reaches us.'
  }),
  Object.freeze({
    id: 'safi-rainwood', name: 'Safi', clanId: 'rainwood', title: 'Herb keeper', elder: false,
    offset: Object.freeze([4, 5]), speed: 0.72, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#d1bd91', legTint: '#718064', capeTint: '#8eaa70', hatTint: '#c3a66f',
    greeting: 'The bitter-leaf tea is for fever. The sweet one is only for company.'
  }),
  Object.freeze({
    id: 'kito-ashwake', name: 'Mzee Kito', clanId: 'ashwake', title: 'Elder beacon-keeper', elder: true,
    offset: Object.freeze([-4, 2]), speed: 0.5, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#c9b39e', legTint: '#747078', capeTint: '#c9a37d', hatTint: '#c6b8a1',
    greeting: 'Stone cools slowly, child. So do old grudges; let both rest before night.'
  }),
  Object.freeze({
    id: 'tavi-ashwake', name: 'Tavi', clanId: 'ashwake', title: 'Flint maker', elder: false,
    offset: Object.freeze([4, -3]), speed: 0.88, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#d39a76', legTint: '#6f625b', capeTint: '#bc7657', hatTint: '#c3a982',
    greeting: 'I can strike a spark from the black rock, but the tinder must be truly dry.'
  }),
  Object.freeze({
    id: 'juma-ashwake', name: 'Juma', clanId: 'ashwake', title: 'Beacon tender', elder: false,
    offset: Object.freeze([2, 6]), speed: 0.74, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#c2b29d', legTint: '#646875', capeTint: '#c28a68', hatTint: '#a9a08c',
    greeting: 'The old beacon still points west. It only needs a patient hand.'
  })
]);

const clanById = new Map(ISLAND_CLANS.map((clan) => [clan.id, clan]));
export const getClan = (clanId) => clanById.get(clanId) || null;

export function sampleSettlerGround(x, z, heightAt = islandHeightAt, seaLevel = 0, options = {}) {
  const clearance = options.clearance ?? SETTLER_GROUND_CLEARANCE;
  const maxSlope = options.maxSlope ?? SETTLER_MAX_SLOPE;
  const height = heightAt(x, z);
  if (!Number.isFinite(height) || height <= seaLevel + clearance) return null;
  const slope = Math.max(
    Math.abs(heightAt(x + 1, z) - height),
    Math.abs(heightAt(x - 1, z) - height),
    Math.abs(heightAt(x, z + 1) - height),
    Math.abs(heightAt(x, z - 1) - height)
  );
  if (!Number.isFinite(slope) || slope > maxSlope) return null;
  return { x, z, y: height, slope };
}

function seededRange(random, min, max) { return min + random.next() * (max - min); }

export function createSettlerSimulation({ seed = 41041, heightAt = islandHeightAt, seaLevel = 0 } = {}) {
  const random = xoshiro128ss(normalizeSeed(seed) ^ 0x4e504353);
  const sample = (x, z, level = seaLevel) => sampleSettlerGround(x, z, heightAt, level);

  function findStart(x, z, clan) {
    const direct = sample(x, z);
    if (direct) return direct;
    for (let radius = 2; radius <= 20; radius += 2) {
      for (let index = 0; index < 12; index += 1) {
        const angle = index / 12 * Math.PI * 2;
        const candidate = sample(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius);
        if (candidate && Math.hypot(candidate.x - clan.home.x, candidate.z - clan.home.z) <= clan.roamRadius) return candidate;
      }
    }
    for (let radius = 2; radius <= clan.roamRadius; radius += 2) {
      for (let index = 0; index < 24; index += 1) {
        const angle = index / 24 * Math.PI * 2;
        const candidate = sample(clan.home.x + Math.cos(angle) * radius, clan.home.z + Math.sin(angle) * radius);
        if (candidate) return candidate;
      }
    }
    return sample(clan.home);
  }

  const settlers = ISLAND_SETTLERS.map((profile) => {
    const clan = getClan(profile.clanId);
    const [offsetX, offsetZ] = profile.offset;
    const start = findStart(clan.home.x + offsetX, clan.home.z + offsetZ, clan);
    if (!start) throw new Error(`No safe ground in ${clan.name} territory for ${profile.name}.`);
    return {
      ...profile,
      clan,
      homeX: clan.home.x,
      homeZ: clan.home.z,
      x: start.x,
      y: start.y + SETTLER_FOOT_OFFSET,
      z: start.z,
      heading: random.next() * Math.PI * 2,
      target: null,
      moving: false,
      travelSpeed: profile.speed,
      pause: seededRange(random, 0.1, 2.2),
      planTime: 0
    };
  });

  const isInsideTerritory = (settler, x, z) => Math.hypot(x - settler.homeX, z - settler.homeZ) <= settler.clan.roamRadius;

  function pathIsWalkable(settler, target, level) {
    const distance = Math.hypot(target.x - settler.x, target.z - settler.z);
    const steps = Math.max(1, Math.ceil(distance / 2.5));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const x = settler.x + (target.x - settler.x) * t;
      const z = settler.z + (target.z - settler.z) * t;
      if (!isInsideTerritory(settler, x, z) || !sample(x, z, level)) return false;
    }
    return true;
  }

  function chooseTarget(settler, level) {
    for (let attempt = 0; attempt < 18; attempt += 1) {
      const angle = random.next() * Math.PI * 2;
      const radius = 5 + Math.sqrt(random.next()) * Math.max(6, settler.clan.roamRadius - 5);
      const target = {
        x: settler.homeX + Math.cos(angle) * radius,
        z: settler.homeZ + Math.sin(angle) * radius
      };
      if (Math.hypot(target.x - settler.x, target.z - settler.z) < 4) continue;
      const ground = sample(target.x, target.z, level);
      if (!ground || !pathIsWalkable(settler, target, level)) continue;
      return { x: target.x, z: target.z };
    }
    return null;
  }

  function update(dt, level = seaLevel) {
    const step = Math.max(0, Math.min(0.1, Number(dt) || 0));
    if (!step) return settlers;
    for (const settler of settlers) {
      settler.moving = false;
      if (settler.target) {
        settler.planTime = Math.max(0, settler.planTime - step);
      } else {
        settler.pause = Math.max(0, settler.pause - step);
        if (settler.pause === 0) {
          settler.target = chooseTarget(settler, level);
          settler.planTime = seededRange(random, 5, 11);
          if (!settler.target) settler.pause = 0.7 + random.next() * 1.3;
        }
      }

      if (!settler.target) continue;
      const dx = settler.target.x - settler.x;
      const dz = settler.target.z - settler.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.38 || settler.planTime === 0) {
        settler.target = null;
        settler.pause = 0.8 + random.next() * 2.2;
        continue;
      }

      const travel = Math.min(distance, settler.travelSpeed * step);
      const nextX = settler.x + dx / distance * travel;
      const nextZ = settler.z + dz / distance * travel;
      const ground = sample(nextX, nextZ, level);
      const nextY = ground ? ground.y + SETTLER_FOOT_OFFSET : NaN;
      const allowedStep = Math.max(0.09, travel * (SETTLER_MAX_SLOPE + 0.2) + 0.04);
      if (!ground || !isInsideTerritory(settler, nextX, nextZ) || Math.abs(nextY - settler.y) > allowedStep) {
        settler.target = null;
        settler.pause = 0.45 + random.next() * 0.75;
        continue;
      }

      settler.x = nextX;
      settler.y = nextY;
      settler.z = nextZ;
      settler.heading = Math.atan2(dx, -dz);
      settler.moving = travel > 0.002;
    }
    return settlers;
  }

  function nearest(x, z, within = Infinity) {
    let selected = null;
    let distance = within;
    for (const settler of settlers) {
      const next = Math.hypot(settler.x - x, settler.z - z);
      if (next < distance) { selected = settler; distance = next; }
    }
    return selected ? { settler: selected, distance } : null;
  }

  return { settlers, update, nearest };
}
