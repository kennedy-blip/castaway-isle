import { islandHeightAt } from './noise.js';
import { normalizeSeed, xoshiro128ss } from './islandWorldgen.js';
import { findWalkablePath, isPositionBlocked, moveCircleWithObstacles } from './worldCollision.js';

export const SETTLER_GROUND_CLEARANCE = 1.05;
export const SETTLER_MAX_SLOPE = 1.7;
export const SETTLER_FOOT_OFFSET = 0.025;

export const ISLAND_CLANS = Object.freeze([
  Object.freeze({
    id: 'tideglass', name: 'Tideglass Kin', badge: 'T', color: '#67c8bd', accent: '#f0ca8d',
    homeName: 'Shellstrand', home: Object.freeze({ x: 0, z: 205 }), roamRadius: 40,
    activities: Object.freeze(['reef fishing', 'shell gathering', 'net mending']),
    lore: 'Tide readers who keep safe reef crossings and remember the old channels.'
  }),
  Object.freeze({
    id: 'rainwood', name: 'Rainwood Circle', badge: 'R', color: '#9fbd78', accent: '#e6c88b',
    homeName: 'Veilwater Falls', home: Object.freeze({ x: -73, z: -103 }), roamRadius: 48,
    activities: Object.freeze(['terraced farming', 'freshwater tending', 'herb gathering']),
    lore: 'Rain catchers and herb keepers who share freshwater paths through the western grove.'
  }),
  Object.freeze({
    id: 'ashwake', name: 'Ashwake Wardens', badge: 'A', color: '#dc9368', accent: '#e6c58d',
    homeName: 'Beacon Reach', home: Object.freeze({ x: -188, z: -116 }), roamRadius: 38,
    activities: Object.freeze(['hunting patrols', 'poultry keeping', 'flint gathering']),
    lore: 'Keepers of the broken beacon, carrying ember stories between the cliffs and shore.'
  })
]);

export const CLAN_WORKSITES = Object.freeze([
  Object.freeze({ id: 'tideglass-wayfinder', clanId: 'tideglass', activity: 'wayfinding', title: 'Reef chart', visual: 'wayfinder', x: 0, z: 204 }),
  Object.freeze({ id: 'tideglass-net', clanId: 'tideglass', activity: 'fishing', title: 'Tide net', visual: 'fishery', x: -8, z: 221 }),
  Object.freeze({ id: 'tideglass-shells', clanId: 'tideglass', activity: 'gathering', title: 'Shell craft', visual: 'shellcraft', x: 8, z: 218 }),
  Object.freeze({ id: 'tideglass-net-mending', clanId: 'tideglass', activity: 'net mending', title: 'Net mending bench', visual: 'fishery', x: -12, z: 214 }),
  Object.freeze({ id: 'tideglass-seed-beds', clanId: 'tideglass', activity: 'seedling care', title: 'Coastal seed beds', visual: 'garden', x: 13, z: 196 }),
  Object.freeze({ id: 'rainwood-spring', clanId: 'rainwood', activity: 'water tending', title: 'Spring catchment', visual: 'spring', x: -89, z: -125 }),
  Object.freeze({ id: 'rainwood-garden', clanId: 'rainwood', activity: 'farming', title: 'Terraced garden', visual: 'garden', x: -90, z: -118 }),
  Object.freeze({ id: 'rainwood-herbs', clanId: 'rainwood', activity: 'gathering', title: 'Herb beds', visual: 'herbs', x: -81, z: -124 }),
  Object.freeze({ id: 'rainwood-reed-traps', clanId: 'rainwood', activity: 'stream trapping', title: 'Reed fish traps', visual: 'fishery', x: -58, z: -107 }),
  Object.freeze({ id: 'rainwood-seed-store', clanId: 'rainwood', activity: 'seed keeping', title: 'Seed stores', visual: 'herbs', x: -88, z: -96 }),
  Object.freeze({ id: 'ashwake-watch', clanId: 'ashwake', activity: 'hunting', title: 'Hunt watch', visual: 'hunt', x: -190, z: -108 }),
  Object.freeze({ id: 'ashwake-flint', clanId: 'ashwake', activity: 'gathering', title: 'Flint bench', visual: 'flint', x: -196, z: -101 }),
  Object.freeze({ id: 'ashwake-coop', clanId: 'ashwake', activity: 'poultry keeping', title: 'Chicken coop', visual: 'coop', x: -184, z: -110 }),
  Object.freeze({ id: 'ashwake-charcoal', clanId: 'ashwake', activity: 'charcoal keeping', title: 'Emberwood rack', visual: 'flint', x: -174, z: -101 }),
  Object.freeze({ id: 'ashwake-forest-edge', clanId: 'ashwake', activity: 'game stewardship', title: 'Forest-edge fodder', visual: 'coop', x: -201, z: -101 })
]);

export const ISLAND_SETTLERS = Object.freeze([
  Object.freeze({
    id: 'bahati-tideglass', name: 'Mzee Bahati', clanId: 'tideglass', householdId: 'tideglass-household-1', familyRole: 'elder', title: 'Elder wayfinder', elder: true, worksiteId: 'tideglass-wayfinder',
    offset: Object.freeze([-6, -2]), speed: 0.56, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#b7d1c5', legTint: '#83938a', capeTint: '#d0bd94', hatTint: '#cbb780',
    greeting: 'When the reef turns silver, follow the quiet water, not the gulls.'
  }),
  Object.freeze({
    id: 'kito-tideglass', name: 'Kito', clanId: 'tideglass', householdId: 'tideglass-household-2', familyRole: 'scout', title: 'Reef patrol guard', elder: false, patrol: true, worksiteId: 'tideglass-net',
    offset: Object.freeze([4, 0]), speed: 0.86, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#8dc8b5', legTint: '#668579', capeTint: '#64b8aa', hatTint: '#b99062',
    greeting: 'The reef pools are generous at low tide. I can show you the safe stones.'
  }),
  Object.freeze({
    id: 'zuri-tideglass', name: 'Zuri', clanId: 'tideglass', householdId: 'tideglass-household-3', familyRole: 'artisan', title: 'Shell carver', elder: false, worksiteId: 'tideglass-shells',
    offset: Object.freeze([0, 6]), speed: 0.74, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#ddbd9b', legTint: '#716c60', capeTint: '#7abdb4', hatTint: '#d2a76d',
    greeting: 'Every shell keeps a different tide-song. Listen before you trade it away.'
  }),
  Object.freeze({
    id: 'amina-tideglass', name: 'Amina', clanId: 'tideglass', householdId: 'tideglass-household-2', familyRole: 'net-mender', title: 'Net mender', elder: false, worksiteId: 'tideglass-net-mending',
    offset: Object.freeze([-8, 9]), speed: 0.7, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#a8cfc3', legTint: '#657b70', capeTint: '#6eaa9a', hatTint: '#c9a777',
    greeting: 'A torn net wastes more than a catch. I mend each knot before the next tide.'
  }),
  Object.freeze({
    id: 'suli-tideglass', name: 'Suli', clanId: 'tideglass', householdId: 'tideglass-household-3', familyRole: 'shore-seedkeeper', title: 'Coastal seed keeper', elder: false, worksiteId: 'tideglass-seed-beds',
    offset: Object.freeze([8, -9]), speed: 0.74, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#c8b77f', legTint: '#756b51', capeTint: '#74ad9d', hatTint: '#d2b36f',
    greeting: 'The salt asters hold the sand together. Leave their seed heads for the next rains.'
  }),
  Object.freeze({
    id: 'nuru-rainwood', name: 'Mzee Nuru', clanId: 'rainwood', householdId: 'rainwood-household-1', familyRole: 'elder', title: 'Elder rainkeeper', elder: true, worksiteId: 'rainwood-spring',
    offset: Object.freeze([-4, 2]), speed: 0.52, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#b4c6a0', legTint: '#75866b', capeTint: '#c5c39a', hatTint: '#c2b88e',
    greeting: 'Water remembers every footstep. Take only what the spring can replace.'
  }),
  Object.freeze({
    id: 'pendo-rainwood', name: 'Pendo', clanId: 'rainwood', householdId: 'rainwood-household-2', familyRole: 'garden-keeper', title: 'Grove patrol guard', elder: false, patrol: true, worksiteId: 'rainwood-garden',
    offset: Object.freeze([3, -4]), speed: 0.82, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#a4c78c', legTint: '#5c7257', capeTint: '#83a968', hatTint: '#d2ad73',
    greeting: 'The leaves turn their pale side before the afternoon rain reaches us.'
  }),
  Object.freeze({
    id: 'safi-rainwood', name: 'Safi', clanId: 'rainwood', householdId: 'rainwood-household-3', familyRole: 'herb-keeper', title: 'Herb keeper', elder: false, worksiteId: 'rainwood-herbs',
    offset: Object.freeze([4, 5]), speed: 0.72, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#d1bd91', legTint: '#718064', capeTint: '#8eaa70', hatTint: '#c3a66f',
    greeting: 'The bitter-leaf tea is for fever. The sweet one is only for company.'
  }),
  Object.freeze({
    id: 'neema-rainwood', name: 'Neema', clanId: 'rainwood', householdId: 'rainwood-household-2', familyRole: 'reed-trap-fisher', title: 'Reed-trap fisher', elder: false, worksiteId: 'rainwood-reed-traps',
    offset: Object.freeze([10, 7]), speed: 0.76, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#82a884', legTint: '#536d55', capeTint: '#709270', hatTint: '#c1ad79',
    greeting: 'I set the reed traps where the stream slows, then leave the smallest fish to grow.'
  }),
  Object.freeze({
    id: 'baraka-rainwood', name: 'Baraka', clanId: 'rainwood', householdId: 'rainwood-household-3', familyRole: 'seed-keeper', title: 'Seed keeper', elder: false, worksiteId: 'rainwood-seed-store',
    offset: Object.freeze([-13, -10]), speed: 0.68, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#c5ad78', legTint: '#6a7158', capeTint: '#8aa277', hatTint: '#c9af79',
    greeting: 'Keep a little seed from every healthy plant. A diverse garden weathers a hard season.'
  }),
  Object.freeze({
    id: 'kito-ashwake', name: 'Mzee Kito', clanId: 'ashwake', householdId: 'ashwake-household-1', familyRole: 'elder', title: 'Beacon patrol guard', elder: true, patrol: true, worksiteId: 'ashwake-watch',
    offset: Object.freeze([-4, 2]), speed: 0.5, wearsHat: true, wearsCape: true, carriesStaff: true,
    bodyTint: '#c9b39e', legTint: '#747078', capeTint: '#c9a37d', hatTint: '#c6b8a1',
    greeting: 'Stone cools slowly, child. So do old grudges; let both rest before night.'
  }),
  Object.freeze({
    id: 'tavi-ashwake', name: 'Tavi', clanId: 'ashwake', householdId: 'ashwake-household-2', familyRole: 'flint-maker', title: 'Flint maker', elder: false, worksiteId: 'ashwake-flint',
    offset: Object.freeze([4, -3]), speed: 0.88, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#d39a76', legTint: '#6f625b', capeTint: '#bc7657', hatTint: '#c3a982',
    greeting: 'I can strike a spark from the black rock, but the tinder must be truly dry.'
  }),
  Object.freeze({
    id: 'juma-ashwake', name: 'Juma', clanId: 'ashwake', householdId: 'ashwake-household-3', familyRole: 'beacon-keeper', title: 'Beacon tender', elder: false, worksiteId: 'ashwake-coop',
    offset: Object.freeze([2, 6]), speed: 0.74, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#c2b29d', legTint: '#646875', capeTint: '#c28a68', hatTint: '#a9a08c',
    greeting: 'The old beacon still points west. It only needs a patient hand.'
  }),
  Object.freeze({
    id: 'zawadi-ashwake', name: 'Zawadi', clanId: 'ashwake', householdId: 'ashwake-household-2', familyRole: 'charcoal-maker', title: 'Charcoal maker', elder: false, worksiteId: 'ashwake-charcoal',
    offset: Object.freeze([8, 8]), speed: 0.72, wearsHat: false, wearsCape: true, carriesStaff: false,
    bodyTint: '#bc8e72', legTint: '#625854', capeTint: '#a96b51', hatTint: '#b7a68a',
    greeting: 'Dry wood makes cleaner charcoal. We let the forest recover between careful cuts.'
  }),
  Object.freeze({
    id: 'doto-ashwake', name: 'Doto', clanId: 'ashwake', householdId: 'ashwake-household-3', familyRole: 'game-steward', title: 'Forest-edge steward', elder: false, worksiteId: 'ashwake-forest-edge',
    offset: Object.freeze([-10, -8]), speed: 0.78, wearsHat: true, wearsCape: false, carriesStaff: false,
    bodyTint: '#d4a582', legTint: '#6b5f56', capeTint: '#bc8163', hatTint: '#bca67d',
    greeting: 'We watch the forest edge so young animals and new shoots have room to return.'
  })
]);

const clanById = new Map(ISLAND_CLANS.map((clan) => [clan.id, clan]));
const worksiteById = new Map(CLAN_WORKSITES.map((worksite) => [worksite.id, worksite]));
export const getClan = (clanId) => clanById.get(clanId) || null;
export const getWorksite = (worksiteId) => worksiteById.get(worksiteId) || null;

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

export function createSettlerSimulation({ seed = 41041, heightAt = islandHeightAt, seaLevel = 0, homes = [], obstacles = [] } = {}) {
  const random = xoshiro128ss(normalizeSeed(seed) ^ 0x4e504353);
  const sample = (x, z, level = seaLevel) => sampleSettlerGround(x, z, heightAt, level);
  const homeByResident = new Map();
  for (const home of homes || []) {
    if (!home?.interior) continue;
    const residents = home.residents?.length ? home.residents : [home.residentId];
    for (const residentId of residents) if (residentId) homeByResident.set(residentId, home);
  }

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
    const profileWorksite = getWorksite(profile.worksiteId);
    const worksiteGround = profileWorksite ? findStart(profileWorksite.x, profileWorksite.z, clan) : null;
    return {
      ...profile,
      clan,
      home: homeByResident.get(profile.id) || null,
      homeX: clan.home.x,
      homeZ: clan.home.z,
      x: start.x,
      y: start.y + SETTLER_FOOT_OFFSET,
      z: start.z,
      heading: random.next() * Math.PI * 2,
      target: null,
      moving: false,
      activity: null,
      activitySiteId: null,
      worksite: worksiteGround ? { ...profileWorksite, x: worksiteGround.x, y: worksiteGround.y, z: worksiteGround.z } : null,
      travelSpeed: profile.speed,
      pause: seededRange(random, 0.1, 2.2),
      patrolIndex: Math.floor(random.next() * 8),
      planTime: 0,
      route: null,
      routeIndex: 0,
      visitedHomeId: null,
      needsHomeExit: false
    };
  });

  const isInsideTerritory = (settler, x, z) => Math.hypot(x - settler.homeX, z - settler.homeZ) <= settler.clan.roamRadius;

  function nearbyObstacles(start, end, radius = 0.32) {
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minZ = Math.min(start.z, end.z);
    const maxZ = Math.max(start.z, end.z);
    return obstacles.filter((obstacle) => {
      const extent = Math.max(0, Number(obstacle.radius) || 0) + radius;
      const bounds = obstacle.type === 'segment'
        ? { minX: Math.min(obstacle.x1, obstacle.x2) - extent, maxX: Math.max(obstacle.x1, obstacle.x2) + extent,
          minZ: Math.min(obstacle.z1, obstacle.z2) - extent, maxZ: Math.max(obstacle.z1, obstacle.z2) + extent }
        : { minX: obstacle.x - extent, maxX: obstacle.x + extent, minZ: obstacle.z - extent, maxZ: obstacle.z + extent };
      return bounds.maxX >= minX && bounds.minX <= maxX && bounds.maxZ >= minZ && bounds.minZ <= maxZ;
    });
  }

  function pathIsWalkable(settler, target, level) {
    const distance = Math.hypot(target.x - settler.x, target.z - settler.z);
    const steps = Math.max(1, Math.ceil(distance / 0.65));
    const start = { x: settler.x, z: settler.z };
    const routeObstacles = nearbyObstacles(start, target);
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const x = settler.x + (target.x - settler.x) * t;
      const z = settler.z + (target.z - settler.z) * t;
      const ground = sample(x, z, level);
      if (!isInsideTerritory(settler, x, z) || !ground
        || isPositionBlocked(x, z, routeObstacles, { radius: 0.28, footY: ground.y + SETTLER_FOOT_OFFSET })) return false;
    }
    return true;
  }

  function planHomePath(settler, destination, level, targetDetails) {
    if (!settler?.home || !destination) return false;
    const route = findWalkablePath({ x: settler.x, z: settler.z }, destination, obstacles, {
      radius: 0.28,
      cellSize: 0.25,
      padding: targetDetails.homeExit ? 5 : 15,
      snapRadius: 2.4,
      maxSearchNodes: 30000,
      footYAt: (x, z) => {
        const ground = heightAt(x, z);
        return Number.isFinite(ground) ? ground + SETTLER_FOOT_OFFSET : NaN;
      },
      canWalkAt: (x, z) => isInsideTerritory(settler, x, z) && Boolean(sample(x, z, level))
    });
    if (!route) return false;
    settler.target = { x: destination.x, z: destination.z, householdId: settler.home.householdId, ...targetDetails };
    settler.route = route.slice(1);
    if (!settler.route.length) settler.route = [{ x: destination.x, z: destination.z }];
    settler.routeIndex = 0;
    const routeLength = route.slice(1).reduce((length, point, index, points) => {
      const previous = index === 0 ? route[0] : points[index - 1];
      return length + Math.hypot(point.x - previous.x, point.z - previous.z);
    }, 0);
    settler.planTime = Math.max(8, routeLength / Math.max(0.2, settler.travelSpeed) + 5);
    settler.pause = 0;
    settler.activity = null;
    settler.activitySiteId = null;
    return true;
  }

  function requestHomeVisit(settlerId, level = seaLevel) {
    const settler = typeof settlerId === 'object'
      ? settlerId
      : settlers.find((entry) => entry.id === settlerId);
    return planHomePath(settler, settler?.home?.interior, level, { homeVisit: true });
  }

  function requestHomeExit(settlerId, level = seaLevel) {
    const settler = typeof settlerId === 'object'
      ? settlerId
      : settlers.find((entry) => entry.id === settlerId);
    return planHomePath(settler, settler?.home?.approach, level, { homeExit: true });
  }

  function chooseTarget(settler, level) {
    if (settler.patrol && random.next() < 0.72) {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const waypoint = settler.patrolIndex % 8;
        settler.patrolIndex = (settler.patrolIndex + 1) % 8;
        const angle = waypoint / 8 * Math.PI * 2 + Math.PI / 8;
        const radius = 9 + (waypoint % 3) * 2.2;
        const target = {
          x: settler.homeX + Math.cos(angle) * radius,
          z: settler.homeZ + Math.sin(angle) * radius,
          patrol: true
        };
        if (Math.hypot(target.x - settler.x, target.z - settler.z) < 3) continue;
        if (sample(target.x, target.z, level) && pathIsWalkable(settler, target, level)) return target;
      }
    }
    if (settler.worksite && random.next() < 0.58) {
      const worksite = settler.worksite;
      const distance = Math.hypot(worksite.x - settler.x, worksite.z - settler.z);
      const target = { x: worksite.x, z: worksite.z, activity: worksite.activity, worksiteId: worksite.id };
      if (distance > 3.5 && sample(worksite.x, worksite.z, level) && pathIsWalkable(settler, target, level)) return target;
    }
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
          settler.activity = null;
          settler.activitySiteId = null;
          let selectedHomeRoute = false;
          if (settler.needsHomeExit && settler.home) {
            selectedHomeRoute = requestHomeExit(settler, level);
            settler.needsHomeExit = false;
          }
          if (!selectedHomeRoute && settler.home && random.next() < 0.17) {
            selectedHomeRoute = requestHomeVisit(settler, level);
          }
          if (!selectedHomeRoute) {
            settler.route = null;
            settler.routeIndex = 0;
            settler.target = chooseTarget(settler, level);
            settler.planTime = settler.target?.activity
              ? Math.max(8, Math.hypot(settler.target.x - settler.x, settler.target.z - settler.z) / settler.travelSpeed + 3)
              : seededRange(random, 5, 11);
          }
          if (!settler.target) settler.pause = 0.7 + random.next() * 1.3;
        }
      }

      if (!settler.target) continue;
      if (settler.planTime === 0) {
        settler.target = null;
        settler.route = null;
        settler.routeIndex = 0;
        settler.activity = null;
        settler.activitySiteId = null;
        settler.pause = 0.45 + random.next() * 0.75;
        continue;
      }
      while (settler.route && settler.routeIndex < settler.route.length) {
        const waypoint = settler.route[settler.routeIndex];
        if (Math.hypot(waypoint.x - settler.x, waypoint.z - settler.z) >= 0.22) break;
        settler.routeIndex += 1;
      }
      const waypoint = settler.route?.[settler.routeIndex] || null;
      const destination = waypoint || settler.target;
      const dx = destination.x - settler.x;
      const dz = destination.z - settler.z;
      const distance = Math.hypot(dx, dz);
      if (!waypoint && distance < 0.38) {
        const target = settler.target;
        const reachedWorksite = Boolean(target.activity);
        const reachedPatrolPoint = Boolean(target.patrol);
        const reachedHome = Boolean(target.homeVisit);
        const reachedHomeExit = Boolean(target.homeExit);
        settler.activity = reachedHome ? 'at home' : reachedWorksite ? target.activity : reachedPatrolPoint ? 'patrol' : null;
        settler.activitySiteId = reachedHome ? target.householdId : reachedWorksite ? target.worksiteId : null;
        if (reachedHome) {
          settler.visitedHomeId = target.householdId;
          settler.needsHomeExit = true;
        }
        settler.target = null;
        settler.route = null;
        settler.routeIndex = 0;
        settler.pause = reachedHome ? 2.2 + random.next() * 1.8
          : reachedWorksite ? 5 + random.next() * 8
            : reachedPatrolPoint ? 1.2 + random.next() * 2.6
              : reachedHomeExit ? 0.35 : 0.8 + random.next() * 2.2;
        continue;
      }
      if (distance < 1e-6) continue;

      const travel = Math.min(distance, settler.travelSpeed * step);
      const movement = moveCircleWithObstacles({ x: settler.x, z: settler.z }, dx / distance * travel, dz / distance * travel, obstacles, {
        radius: 0.28, footY: settler.y
      });
      const nextX = movement.x;
      const nextZ = movement.z;
      const actualTravel = Math.hypot(movement.dx, movement.dz);
      const ground = sample(nextX, nextZ, level);
      const nextY = ground ? ground.y + SETTLER_FOOT_OFFSET : NaN;
      const allowedStep = Math.max(0.09, travel * (SETTLER_MAX_SLOPE + 0.2) + 0.04);
      if (!ground || !isInsideTerritory(settler, nextX, nextZ) || Math.abs(nextY - settler.y) > allowedStep
        || (travel > 0.01 && actualTravel < travel * 0.12)) {
        settler.target = null;
        settler.route = null;
        settler.routeIndex = 0;
        settler.activity = null;
        settler.activitySiteId = null;
        settler.pause = 0.45 + random.next() * 0.75;
        continue;
      }

      settler.x = nextX;
      settler.y = nextY;
      settler.z = nextZ;
      settler.heading = Math.atan2(movement.dx, -movement.dz);
      settler.moving = actualTravel > 0.002;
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

  return { settlers, update, nearest, requestHomeVisit, requestHomeExit };
}
