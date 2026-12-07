import * as THREE from 'three';
import { CLAN_WORKSITES, ISLAND_CLANS, ISLAND_SETTLERS } from './settlers.js';
import { flattenTerrainPads } from './terrain.js';
import { WATERFALL_SITE } from './waterfallVisuals.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const HOUSE_WIDTH = 3.9;
const HOUSE_DEPTH = 3.5;
const HOUSE_DOOR_WIDTH = 1.2;
const HOUSE_WALL_HEIGHT = 1.72;
const FOOTPRINT_SAMPLES = Object.freeze([
  [0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1],
  [0, -1], [0, 1], [-1, 0], [1, 0]
]);

// Stable clearings picked on this seed's low-slope ground; the runtime refits each pad to its terrain.
const HOUSEHOLD_SITE_ANCHORS = Object.freeze({
  tideglass: Object.freeze([{ x: 1.5, z: 187.5 }, { x: 0.5, z: 213 }, { x: -2, z: 194 }]),
  rainwood: Object.freeze([{ x: -75.5, z: -95 }, { x: -75, z: -117.5 }, { x: -67, z: -121.5 }]),
  ashwake: Object.freeze([{ x: -180, z: -116 }, { x: -171.5, z: -115 }, { x: -164.5, z: -117 }])
});

export const CLAN_HOUSING_CLEARINGS = Object.freeze(ISLAND_CLANS.map((clan) => Object.freeze({
  x: clan.home.x, z: clan.home.z, radius: 25
})));

const HOME_STYLES = Object.freeze({
  tideglass: Object.freeze({
    title: 'Shellstrand reed-and-shell', kind: 'coastal',
    floor: '#b59668', wall: '#c6b18a', roof: '#bda46d', support: '#73583e', trim: '#537f7a', accent: '#e3c98f', woven: '#d8c397'
  }),
  rainwood: Object.freeze({
    title: 'Rainwood forest-thatched', kind: 'forest',
    floor: '#735a42', wall: '#72805c', roof: '#526d4c', support: '#4c5c40', trim: '#3f5942', accent: '#b8c98a', woven: '#a7b38a'
  }),
  ashwake: Object.freeze({
    title: 'Ashwake basalt-and-ember', kind: 'volcanic',
    floor: '#66584b', wall: '#827164', roof: '#755748', support: '#48413d', trim: '#3f3c3b', accent: '#df9168', woven: '#b8886d'
  })
});

function addPart(group, geometry, material, position, rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function localToWorld(center, yaw, x, z) {
  return {
    x: center.x + Math.cos(yaw) * x + Math.sin(yaw) * z,
    z: center.z - Math.sin(yaw) * x + Math.cos(yaw) * z
  };
}

function sampleFootprint(heightAt, x, z, yaw) {
  const values = [];
  for (const [u, v] of FOOTPRINT_SAMPLES) {
    const point = localToWorld({ x, z }, yaw, u * (HOUSE_WIDTH / 2 + 0.12), v * (HOUSE_DEPTH / 2 + 0.12));
    const height = heightAt(point.x, point.z);
    if (!Number.isFinite(height)) return null;
    values.push(height);
  }
  return values;
}

function distanceToWaterfallChannel(x, z) {
  const length = WATERFALL_SITE.plungeZ - WATERFALL_SITE.crestZ;
  const t = clamp((z - WATERFALL_SITE.crestZ) / length, 0, 1);
  return Math.hypot(x - WATERFALL_SITE.x, z - (WATERFALL_SITE.crestZ + t * length));
}

function selectHouseholdSites(clan, heightAt) {
  const anchors = HOUSEHOLD_SITE_ANCHORS[clan.id] || [];
  const worksites = CLAN_WORKSITES.filter((site) => site.clanId === clan.id);
  const waterfallClearance = WATERFALL_SITE.width / 2 + Math.hypot(HOUSE_WIDTH / 2 + 0.12, HOUSE_DEPTH / 2 + 0.12) + 1.3;
  const selected = [];
  return anchors.map((anchor) => {
    let best = null;
    const yaw = Math.atan2(clan.home.x - anchor.x, clan.home.z - anchor.z);
    for (let dx = -1.5; dx <= 1.5001; dx += 0.5) {
      for (let dz = -1.5; dz <= 1.5001; dz += 0.5) {
        const x = anchor.x + dx;
        const z = anchor.z + dz;
        if (Math.hypot(x - clan.home.x, z - clan.home.z) < 7.4) continue;
        if (distanceToWaterfallChannel(x, z) < waterfallClearance) continue;
        if (worksites.some((worksite) => Math.hypot(worksite.x - x, worksite.z - z) < 5.5)) continue;
        if (selected.some((site) => Math.hypot(site.x - x, site.z - z) < 6.3)) continue;
        const samples = sampleFootprint(heightAt, x, z, yaw);
        if (!samples || Math.min(...samples) < 1.4) continue;
        const spread = Math.max(...samples) - Math.min(...samples);
        const score = spread * 3 + Math.hypot(dx, dz) * 0.14;
        if (!best || score < best.score) best = { x, z, yaw, score, spread };
      }
    }
    const site = best || { ...anchor, yaw, spread: Infinity };
    selected.push(site);
    return site;
  });
}

function addClanStyleDetails(home, clan, style, wallMaterial, trimMaterial, accentMaterial, supportMaterial, index) {
  if (style.kind === 'coastal') {
    for (const y of [0.55, 1.1, 1.55]) {
      addPart(home, new THREE.BoxGeometry(0.055, 0.045, HOUSE_DEPTH - 0.22), trimMaterial, [-HOUSE_WIDTH / 2 + 0.11, y, 0]);
      addPart(home, new THREE.BoxGeometry(0.055, 0.045, HOUSE_DEPTH - 0.22), trimMaterial, [HOUSE_WIDTH / 2 - 0.11, y, 0]);
    }
    for (const side of [-1, 1]) {
      addPart(home, new THREE.SphereGeometry(0.13, 10, 8), accentMaterial,
        [side * 0.31, 1.84, HOUSE_DEPTH / 2 + 0.08], [Math.PI / 2, 0, side * 0.25], [1, 0.64, 0.34]);
    }
    addPart(home, new THREE.TorusGeometry(0.28, 0.035, 6, 16), trimMaterial,
      [0, 1.03, HOUSE_DEPTH / 2 + 0.06], [0, 0, 0]);
    const shellMark = addPart(home, new THREE.ConeGeometry(0.12, 0.2, 6), accentMaterial,
      [0, 1.03, HOUSE_DEPTH / 2 + 0.07], [Math.PI, 0, 0]);
    shellMark.name = `${clan.name} doorway shell crest`;
  } else if (style.kind === 'forest') {
    for (const x of [-1.48, -0.94, -0.4, 0.4, 0.94, 1.48]) {
      addPart(home, new THREE.CylinderGeometry(0.025, 0.035, 1.55, 5), supportMaterial,
        [x, 0.97, -HOUSE_DEPTH / 2 + 0.13]);
    }
    addPart(home, new THREE.CylinderGeometry(0.055, 0.065, HOUSE_WIDTH - 0.2, 6), trimMaterial,
      [0, 1.55, -HOUSE_DEPTH / 2 - 0.08], [0, 0, Math.PI / 2]);
    addPart(home, new THREE.CylinderGeometry(0.25, 0.3, 0.5, 9), wallMaterial,
      [1.45, 0.27, -1.12]);
    addPart(home, new THREE.TorusGeometry(0.08, 0.018, 5, 12), accentMaterial,
      [1.45, 0.54, -1.12], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      addPart(home, new THREE.ConeGeometry(0.19, 0.7, 5), accentMaterial,
        [side * 1.64, 1.7, 0.13 + index * 0.03], [0, 0, side * 0.2], [0.56, 1, 0.72]);
    }
  } else {
    const basaltMaterial = new THREE.MeshStandardMaterial({ color: '#494541', roughness: 1 });
    for (const z of [-1.35, -0.72, 0, 0.72, 1.35]) {
      for (const side of [-1, 1]) {
        addPart(home, new THREE.DodecahedronGeometry(0.19, 0), basaltMaterial,
          [side * (HOUSE_WIDTH / 2 + 0.02), 0.19 + (Math.abs(z) % 0.16), z], [0.15, z * 0.28, 0.12], [1.15, 0.68, 0.82]);
      }
    }
    for (const x of [-1.7, 1.7]) {
      addPart(home, new THREE.CylinderGeometry(0.13, 0.19, 0.72, 6), supportMaterial,
        [x, 2.34, -0.52]);
      addPart(home, new THREE.ConeGeometry(0.16, 0.18, 6), trimMaterial,
        [x, 2.79, -0.52]);
    }
    addPart(home, new THREE.SphereGeometry(0.095, 9, 7),
      new THREE.MeshStandardMaterial({ color: '#ff965f', emissive: '#e65020', emissiveIntensity: 0.8, roughness: 0.4 }),
      [0, 1.84, HOUSE_DEPTH / 2 + 0.08]);
  }
  for (const side of [-1, 1]) {
    addPart(home, new THREE.CylinderGeometry(0.042, 0.055, HOUSE_WALL_HEIGHT + 0.06, 6), supportMaterial,
      [side * HOUSE_WIDTH / 2, 0.16 + HOUSE_WALL_HEIGHT / 2, HOUSE_DEPTH / 2]);
  }
  // Keep a material reference in the hierarchy for visual regression and accessibility diagnostics.
  wallMaterial.userData.clanPalette = clan.id;
}

function createHouseholdHome(scene, clan, heightAt, index, site, resident, householdResidents = []) {
  const style = HOME_STYLES[clan.id] || HOME_STYLES.tideglass;
  const yaw = site.yaw;
  const center = { x: site.x, z: site.z };
  const ground = heightAt(center.x, center.z);
  if (!Number.isFinite(ground)) return { group: null, obstacles: [] };
  const samples = sampleFootprint(heightAt, center.x, center.z, yaw) || [ground];
  const terrainSpread = Math.max(...samples) - Math.min(...samples);
  const home = new THREE.Group();
  home.name = `${clan.name} ${style.title} dwelling ${index + 1} · door-tested household home`;
  home.userData.clanId = clan.id;
  home.userData.householdStyle = style.kind;
  home.position.set(center.x, ground - 0.16, center.z);
  home.rotation.y = yaw;

  const floorMaterial = new THREE.MeshStandardMaterial({ color: style.floor, roughness: 0.94 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: style.wall, roughness: 0.96, side: THREE.DoubleSide });
  const supportMaterial = new THREE.MeshStandardMaterial({ color: style.support, roughness: 0.97 });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: style.roof, roughness: 0.98, side: THREE.DoubleSide });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: style.trim, roughness: 0.9 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: style.accent, roughness: 0.82 });
  const matMaterial = new THREE.MeshStandardMaterial({ color: style.woven, roughness: 1, side: THREE.DoubleSide });
  addPart(home, new THREE.BoxGeometry(HOUSE_WIDTH + 0.2, 0.16, HOUSE_DEPTH + 0.2), floorMaterial, [0, 0.08, 0]);

  // The floor's top is level with the terrain at its center; variable short piers meet any lower corners.
  for (const xSign of [-1, 1]) for (const zSign of [-1, 1]) {
    const localX = xSign * (HOUSE_WIDTH / 2 - 0.18);
    const localZ = zSign * (HOUSE_DEPTH / 2 - 0.18);
    const world = localToWorld(center, yaw, localX, localZ);
    const cornerGround = heightAt(world.x, world.z);
    const localGround = Number.isFinite(cornerGround) ? cornerGround - home.position.y : 0;
    const pierHeight = -localGround;
    if (pierHeight <= 0.04) continue;
    const pier = addPart(home, new THREE.CylinderGeometry(0.095, 0.14, pierHeight + 0.025, style.kind === 'volcanic' ? 5 : 6), supportMaterial,
      [localX, (localGround - 0.025) / 2, localZ]);
    pier.name = `${clan.name} terrain-seated support pier`;
  }

  // The side and rear walls stop short of the front centre, leaving a full-width walk-through doorway.
  addPart(home, new THREE.BoxGeometry(0.16, HOUSE_WALL_HEIGHT, HOUSE_DEPTH), wallMaterial,
    [-HOUSE_WIDTH / 2, 0.16 + HOUSE_WALL_HEIGHT / 2, 0]);
  addPart(home, new THREE.BoxGeometry(0.16, HOUSE_WALL_HEIGHT, HOUSE_DEPTH), wallMaterial,
    [HOUSE_WIDTH / 2, 0.16 + HOUSE_WALL_HEIGHT / 2, 0]);
  addPart(home, new THREE.BoxGeometry(HOUSE_WIDTH, HOUSE_WALL_HEIGHT, 0.16), wallMaterial,
    [0, 0.16 + HOUSE_WALL_HEIGHT / 2, -HOUSE_DEPTH / 2]);
  const frontSection = (HOUSE_WIDTH - HOUSE_DOOR_WIDTH) / 2;
  for (const side of [-1, 1]) {
    addPart(home, new THREE.BoxGeometry(frontSection, HOUSE_WALL_HEIGHT, 0.16), wallMaterial,
      [side * (HOUSE_DOOR_WIDTH / 2 + frontSection / 2), 0.16 + HOUSE_WALL_HEIGHT / 2, HOUSE_DEPTH / 2]);
  }
  addPart(home, new THREE.BoxGeometry(HOUSE_DOOR_WIDTH + 0.2, 0.14, 0.18), supportMaterial,
    [0, 0.16 + HOUSE_WALL_HEIGHT - 0.04, HOUSE_DEPTH / 2]);

  const roofGeometry = style.kind === 'coastal'
    ? new THREE.ConeGeometry(2.75, 1.75, 6)
    : style.kind === 'forest'
      ? new THREE.ConeGeometry(2.65, 2.35, 4)
      : new THREE.ConeGeometry(2.85, 1.8, 5);
  const roof = addPart(home, roofGeometry, roofMaterial, [0, style.kind === 'forest' ? 2.76 : 2.58, 0],
    [0, style.kind === 'forest' ? Math.PI / 4 : Math.PI / 6, 0], [1.08, 1, 0.96]);
  roof.name = `${clan.name} ${style.title} roof`;
  const eave = addPart(home, new THREE.BoxGeometry(HOUSE_WIDTH + 0.48, 0.12, HOUSE_DEPTH + 0.48), trimMaterial,
    [0, 1.83, 0]);
  eave.name = `${clan.name} distinctive house eaves`;
  for (const x of [-1.32, -0.44, 0.44, 1.32]) {
    const rafter = addPart(home, new THREE.CylinderGeometry(0.022, 0.03, 2.75, 5), supportMaterial,
      [x, 1.83 + Math.abs(x) * 0.18, 0], [Math.PI / 2, 0, Math.sign(x) * 0.58]);
    rafter.name = `${clan.name} roof rafter`;
  }
  addClanStyleDetails(home, clan, style, wallMaterial, trimMaterial, accentMaterial, supportMaterial, index);

  const sleepingMat = addPart(home, new THREE.BoxGeometry(1.15, 0.055, 0.7), matMaterial,
    [-0.72, 0.22, -0.25]);
  sleepingMat.name = `${clan.name} woven family sleeping mat`;
  const storagePot = addPart(home, new THREE.BoxGeometry(0.36, 0.34, 0.36), accentMaterial,
    [0.82, 0.34, -0.68]);
  storagePot.name = 'household storage chest';
  const windowFrame = addPart(home, new THREE.BoxGeometry(0.42, 0.06, 0.07), supportMaterial,
    [0, 1.16, -HOUSE_DEPTH / 2 - 0.09]);
  windowFrame.name = 'small rear vent lintel';
  const entryRamp = addPart(home, new THREE.BoxGeometry(1.1, 0.12, 0.78), trimMaterial,
    [0, 0.15, HOUSE_DEPTH / 2 + 0.25], [0.13, 0, 0]);
  entryRamp.name = `${clan.name} low entry ramp`;
  scene.add(home);

  const wallLines = [
    [[-HOUSE_WIDTH / 2, -HOUSE_DEPTH / 2], [-HOUSE_WIDTH / 2, HOUSE_DEPTH / 2]],
    [[HOUSE_WIDTH / 2, -HOUSE_DEPTH / 2], [HOUSE_WIDTH / 2, HOUSE_DEPTH / 2]],
    [[-HOUSE_WIDTH / 2, -HOUSE_DEPTH / 2], [HOUSE_WIDTH / 2, -HOUSE_DEPTH / 2]],
    [[-HOUSE_WIDTH / 2, HOUSE_DEPTH / 2], [-HOUSE_DOOR_WIDTH / 2, HOUSE_DEPTH / 2]],
    [[HOUSE_DOOR_WIDTH / 2, HOUSE_DEPTH / 2], [HOUSE_WIDTH / 2, HOUSE_DEPTH / 2]]
  ];
  const obstacles = wallLines.map(([[x1, z1], [x2, z2]]) => {
    const start = localToWorld(center, yaw, x1, z1);
    const end = localToWorld(center, yaw, x2, z2);
    return {
      type: 'segment', kind: 'home-wall', x1: start.x, z1: start.z, x2: end.x, z2: end.z,
      radius: 0.12, y: ground, height: HOUSE_WALL_HEIGHT, clanId: clan.id,
      householdId: resident?.householdId || `${clan.id}-household-${index + 1}`
    };
  });
  const doorway = localToWorld(center, yaw, 0, HOUSE_DEPTH / 2);
  const approach = localToWorld(center, yaw, 0, HOUSE_DEPTH / 2 + 1.05);
  const interior = localToWorld(center, yaw, 0, -0.25);
  return {
    group: home, obstacles, center, ground, terrainSpread,
    naturalTerrainSpread: Number.isFinite(site.spread) ? site.spread : terrainSpread,
    doorWidth: HOUSE_DOOR_WIDTH,
    doorway, approach, interior, yaw, style: style.title, styleId: style.kind,
    residentId: resident?.id || null, residentName: resident?.name || 'Clan household',
    residents: (householdResidents.length ? householdResidents : resident ? [resident] : []).map((entry) => entry.id),
    householdId: resident?.householdId || `${clan.id}-household-${index + 1}`
  };
}

function createCommunalFire(group, clan) {
  const stone = new THREE.MeshStandardMaterial({ color: '#656a62', roughness: 1 });
  const log = new THREE.MeshStandardMaterial({ color: '#513a29', roughness: 1 });
  for (let index = 0; index < 8; index += 1) {
    const angle = index / 8 * Math.PI * 2;
    addPart(group, new THREE.DodecahedronGeometry(0.17, 0), stone,
      [Math.cos(angle) * 0.62, 0.1, Math.sin(angle) * 0.62], [angle * 0.3, angle, 0.12], [1.25, 0.72, 0.94]);
  }
  for (let index = 0; index < 3; index += 1) {
    addPart(group, new THREE.CylinderGeometry(0.08, 0.105, 0.86, 6), log,
      [0, 0.18, 0], [0, index * Math.PI / 3, Math.PI / 2]);
  }
  const flame = addPart(group, new THREE.ConeGeometry(0.32, 0.86, 7),
    new THREE.MeshStandardMaterial({ color: '#ff9d45', emissive: '#ec4817', emissiveIntensity: 1.25, roughness: 0.3, transparent: true, opacity: 0.82 }),
    [0, 0.62, 0]);
  flame.name = `${clan.name} night hearth flame`;
  flame.layers.enable(1);
  const ember = addPart(group, new THREE.SphereGeometry(0.2, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ff6e2f', toneMapped: false }), [0, 0.15, 0], [0, 0, 0], [1.3, 0.42, 1.3]);
  ember.name = 'glowing communal embers';
  const light = new THREE.PointLight('#ff9956', 0, 18, 1.7);
  light.position.set(0, 1.15, 0);
  group.add(light);
  return { flame, ember, light };
}

export function createClanCamps(scene, heightAt, { terrainGeometry = null } = {}) {
  const camps = [];
  const obstacles = [];
  const homes = [];
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#604936', roughness: 0.9 });
  const plannedHomes = ISLAND_CLANS.flatMap((clan) => {
    const residents = ISLAND_SETTLERS.filter((settler) => settler.clanId === clan.id);
    return selectHouseholdSites(clan, heightAt).map((site, index) => {
      const householdId = `${clan.id}-household-${index + 1}`;
      const householdResidents = residents.filter((resident) => resident.householdId === householdId);
      return { clan, site, resident: householdResidents[0] || residents[index], householdResidents, index };
    });
  });
  if (terrainGeometry) {
    const pads = plannedHomes.map(({ site }) => ({ x: site.x, y: heightAt(site.x, site.z), z: site.z }));
    flattenTerrainPads(terrainGeometry, pads);
  }

  ISLAND_CLANS.forEach((clan, index) => {
    const group = new THREE.Group();
    group.name = `${clan.name} communal hearth · ${clan.homeName}`;
    const campHeight = heightAt(clan.home.x, clan.home.z);
    if (Number.isFinite(campHeight)) group.position.set(clan.home.x, campHeight + 0.025, clan.home.z);

    const pole = addPart(group, new THREE.CylinderGeometry(0.035, 0.055, 2.15, 7), poleMaterial, [0, 1.075, -1.2]);
    pole.name = 'weathered clan banner pole';
    const banner = addPart(group, new THREE.PlaneGeometry(0.82, 0.52),
      new THREE.MeshStandardMaterial({ color: clan.color, roughness: 0.78, side: THREE.DoubleSide }),
      [0.43, 1.72, -1.17]);
    banner.name = `${clan.name} cloth mark`;
    addPart(group, new THREE.CircleGeometry(0.095, 12), new THREE.MeshBasicMaterial({ color: clan.accent, side: THREE.DoubleSide }),
      [0.43, 1.72, -1.15]);

    const ring = addPart(group, new THREE.TorusGeometry(0.66, 0.025, 5, 24),
      new THREE.MeshStandardMaterial({ color: clan.accent, roughness: 0.84 }), [0, 0.035, 0], [Math.PI / 2, 0, 0]);
    ring.name = `${clan.name} shared hearth ring`;
    const hearth = createCommunalFire(group, clan);
    scene.add(group);

    for (const planned of plannedHomes.filter((home) => home.clan.id === clan.id)) {
      const home = createHouseholdHome(scene, clan, heightAt, planned.index, planned.site, planned.resident, planned.householdResidents);
      if (home.group) homes.push({ ...home, clan });
      obstacles.push(...home.obstacles);
    }
    camps.push({ group, banner, phase: index * 1.9, clan, hearth });
  });
  return { camps, homes, obstacles };
}

export function updateClanCamps(campState, elapsed, wind = 1, daylight = 1) {
  const camps = Array.isArray(campState) ? campState : campState?.camps || [];
  const night = clamp((0.38 - Number(daylight || 0)) / 0.38, 0, 1);
  for (const camp of camps) {
    camp.banner.rotation.z = Math.sin(elapsed * 1.65 + camp.phase) * 0.055 * Math.min(1.8, Math.max(0.35, wind));
    const flicker = 0.85 + Math.sin(elapsed * 9.7 + camp.phase) * 0.08 + Math.sin(elapsed * 15.1 + camp.phase * 0.7) * 0.05;
    camp.hearth.flame.visible = night > 0.03;
    camp.hearth.ember.visible = night > 0.02;
    camp.hearth.flame.scale.set(0.9 + flicker * 0.08, flicker, 0.9 + flicker * 0.08);
    camp.hearth.light.intensity = night * 1.9 * flicker;
  }
}
