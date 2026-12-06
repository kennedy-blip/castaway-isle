import * as THREE from 'three';
import { ISLAND_CLANS, ISLAND_SETTLERS } from './settlers.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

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

function createHouseholdHome(scene, clan, heightAt, index, offset) {
  const width = 3.9;
  const depth = 3.5;
  const doorWidth = 1.2;
  const wallHeight = 1.72;
  const yaw = offset.yaw;
  const center = { x: clan.home.x + offset.x, z: clan.home.z + offset.z };
  const ground = heightAt(center.x, center.z);
  if (!Number.isFinite(ground)) return { group: null, obstacles: [] };
  const home = new THREE.Group();
  home.name = `${clan.name} family dwelling ${index + 1} · enterable thatch home`;
  home.position.set(center.x, ground + 0.03, center.z);
  home.rotation.y = yaw;

  const floorMaterial = new THREE.MeshStandardMaterial({ color: '#8a6945', roughness: 0.96 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: '#88724f', roughness: 0.98, side: THREE.DoubleSide });
  const postMaterial = new THREE.MeshStandardMaterial({ color: '#513f2c', roughness: 0.98 });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: '#99754a', roughness: 1, side: THREE.DoubleSide });
  const matMaterial = new THREE.MeshStandardMaterial({ color: index === 1 ? '#9d7b5d' : '#718a69', roughness: 1, side: THREE.DoubleSide });
  addPart(home, new THREE.BoxGeometry(width + 0.2, 0.16, depth + 0.2), floorMaterial, [0, 0.1, 0]);

  // Side and rear walls deliberately stop short of the front centre, leaving a real doorway.
  addPart(home, new THREE.BoxGeometry(0.16, wallHeight, depth), wallMaterial, [-width / 2, 0.16 + wallHeight / 2, 0]);
  addPart(home, new THREE.BoxGeometry(0.16, wallHeight, depth), wallMaterial, [width / 2, 0.16 + wallHeight / 2, 0]);
  addPart(home, new THREE.BoxGeometry(width, wallHeight, 0.16), wallMaterial, [0, 0.16 + wallHeight / 2, -depth / 2]);
  const frontSection = (width - doorWidth) / 2;
  for (const side of [-1, 1]) {
    addPart(home, new THREE.BoxGeometry(frontSection, wallHeight, 0.16), wallMaterial,
      [side * (doorWidth / 2 + frontSection / 2), 0.16 + wallHeight / 2, depth / 2]);
    addPart(home, new THREE.CylinderGeometry(0.07, 0.09, wallHeight + 0.12, 6), postMaterial,
      [side * doorWidth / 2, 0.16 + wallHeight / 2, depth / 2]);
  }
  addPart(home, new THREE.BoxGeometry(doorWidth + 0.2, 0.14, 0.18), postMaterial,
    [0, 0.16 + wallHeight - 0.04, depth / 2]);

  const roof = addPart(home, new THREE.ConeGeometry(2.85, 2.05, 4), roofMaterial,
    [0, 2.73, 0], [0, Math.PI / 4, 0], [1.08, 1, 0.95]);
  roof.name = `${clan.name} woven palm-thatch hip roof`;
  for (const x of [-1.32, -0.44, 0.44, 1.32]) {
    const ridge = addPart(home, new THREE.CylinderGeometry(0.022, 0.03, 2.75, 5), postMaterial,
      [x, 1.9 + Math.abs(x) * 0.18, 0], [Math.PI / 2, 0, Math.sign(x) * 0.58]);
    ridge.name = 'visible roof rafter';
  }

  const sleepingMat = addPart(home, new THREE.BoxGeometry(1.15, 0.055, 0.7), matMaterial,
    [-0.72, 0.22, -0.25], [0, 0, 0], [1, 1, 1]);
  sleepingMat.name = 'woven family sleeping mat';
  addPart(home, new THREE.BoxGeometry(0.36, 0.34, 0.36), new THREE.MeshStandardMaterial({ color: '#ad7951', roughness: 0.9 }),
    [0.82, 0.34, -0.68]);
  const windowFrame = addPart(home, new THREE.BoxGeometry(0.42, 0.06, 0.07), postMaterial,
    [0, 1.16, -depth / 2 - 0.09]);
  windowFrame.name = 'small rear vent lintel';
  scene.add(home);

  const wallLines = [
    [[-width / 2, -depth / 2], [-width / 2, depth / 2]],
    [[width / 2, -depth / 2], [width / 2, depth / 2]],
    [[-width / 2, -depth / 2], [width / 2, -depth / 2]],
    [[-width / 2, depth / 2], [-doorWidth / 2, depth / 2]],
    [[doorWidth / 2, depth / 2], [width / 2, depth / 2]]
  ];
  const obstacles = wallLines.map(([[x1, z1], [x2, z2]]) => {
    const start = localToWorld(center, yaw, x1, z1);
    const end = localToWorld(center, yaw, x2, z2);
    return {
      type: 'segment', kind: 'home-wall', x1: start.x, z1: start.z, x2: end.x, z2: end.z,
      radius: 0.12, y: ground, height: wallHeight, clanId: clan.id
    };
  });
  return { group: home, obstacles, center, ground, doorWidth };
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

export function createClanCamps(scene, heightAt) {
  const camps = [];
  const obstacles = [];
  const homes = [];
  const householdOffsets = [
    { x: -4.4, z: -2.5, yaw: 0.2 },
    { x: 4.5, z: -2.5, yaw: -0.18 },
    { x: 0, z: 5.2, yaw: Math.PI }
  ];
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#604936', roughness: 0.9 });

  ISLAND_CLANS.forEach((clan, index) => {
    const group = new THREE.Group();
    group.name = `${clan.name} communal hearth · ${clan.homeName}`;
    group.position.set(clan.home.x, heightAt(clan.home.x, clan.home.z) + 0.025, clan.home.z);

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

    householdOffsets.forEach((offset, homeIndex) => {
      const home = createHouseholdHome(scene, clan, heightAt, homeIndex, offset);
      const resident = ISLAND_SETTLERS.filter((settler) => settler.clanId === clan.id)[homeIndex];
      if (home.group) homes.push({
        ...home, clan, residentId: resident?.id || null, residentName: resident?.name || 'Clan household',
        residents: resident ? [resident.id] : [], householdId: resident?.householdId || `${clan.id}-household-${homeIndex + 1}`
      });
      obstacles.push(...home.obstacles);
    });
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
