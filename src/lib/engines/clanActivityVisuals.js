import * as THREE from 'three';
import { CLAN_WORKSITES, ISLAND_CLANS } from './settlers.js';

const TAU = Math.PI * 2;

function makeBoundaryGround(heightAt, clan, angle, radius) {
  for (const factor of [1, 0.97, 0.94, 0.9]) {
    const r = radius * factor;
    for (const offset of [0, -0.035, 0.035, -0.07, 0.07]) {
      const a = angle + offset;
      const x = clan.home.x + Math.cos(a) * r;
      const z = clan.home.z + Math.sin(a) * r;
      const y = heightAt(x, z);
      if (!Number.isFinite(y) || y < 1.1 || y > 54) continue;
      const slope = Math.max(
        Math.abs(heightAt(x + 1, z) - y), Math.abs(heightAt(x - 1, z) - y),
        Math.abs(heightAt(x, z + 1) - y), Math.abs(heightAt(x, z - 1) - y)
      );
      if (slope < 2.4) return { x, y, z, angle: a };
    }
  }
  return null;
}

function placeFenceRail(mesh, instance, a, b, heightOffset, color) {
  const start = new THREE.Vector3(a.x, a.y + heightOffset, a.z);
  const end = new THREE.Vector3(b.x, b.y + heightOffset, b.z);
  const direction = end.clone().sub(start);
  const length = direction.length();
  if (length < 0.1) return false;
  const dummy = new THREE.Object3D();
  dummy.position.copy(start).add(end).multiplyScalar(0.5);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.normalize());
  dummy.scale.set(length, 1, 1);
  dummy.updateMatrix();
  mesh.setMatrixAt(instance, dummy.matrix);
  mesh.setColorAt(instance, color);
  return true;
}

export function setClanGateOpen(gate, open) {
  if (!gate) return false;
  gate.opened = Boolean(open);
  gate.manuallyClosed = !gate.opened;
  gate.group.rotation.y = gate.closedYaw + (gate.opened ? -Math.PI / 2 : 0);
  gate.obstacle.enabled = !gate.opened;
  return gate.opened;
}

/** Open a nearby gate before the movement solver can wedge the player against it. */
export function openClanGatesNear(gates, x, z, range = 3.4) {
  let opened = 0;
  for (const gate of gates || []) {
    const distance = Math.hypot(gate.x - x, gate.z - z);
    if (gate.manuallyClosed && distance > range * 1.75) gate.manuallyClosed = false;
    if (gate.opened || gate.manuallyClosed || distance > range) continue;
    setClanGateOpen(gate, true);
    opened += 1;
  }
  return opened;
}

function createTerritoryFences(scene, heightAt) {
  const samples = 72;
  const postMaterial = new THREE.MeshStandardMaterial({ color: '#806044', roughness: 0.96 });
  const railMaterial = new THREE.MeshStandardMaterial({ color: '#76563b', roughness: 0.96 });
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.095, 1.18, 6), postMaterial, ISLAND_CLANS.length * samples);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 0.13), railMaterial, ISLAND_CLANS.length * (samples - 1) * 2);
  posts.name = 'weathered clan perimeter fence posts';
  rails.name = 'paired timber rails around clan compounds';
  posts.castShadow = rails.castShadow = true;
  posts.receiveShadow = rails.receiveShadow = true;
  posts.frustumCulled = rails.frustumCulled = false;
  const gates = [];
  const obstacles = [];
  let postIndex = 0;
  let railIndex = 0;

  for (const clan of ISLAND_CLANS) {
    const radius = clan.roamRadius * 0.86;
    const points = Array.from({ length: samples }, (_, index) => makeBoundaryGround(heightAt, clan, index / samples * TAU, radius));
    const gateIndex = Math.round(samples / 4);
    const gateA = points[gateIndex];
    const gateB = points[(gateIndex + 1) % samples];
    for (let index = 0; index < samples; index += 1) {
      const point = points[index];
      if (point) {
        const post = new THREE.Object3D();
        post.position.set(point.x, point.y + 0.59, point.z);
        post.rotation.y = point.angle;
        post.updateMatrix();
        posts.setMatrixAt(postIndex, post.matrix);
        posts.setColorAt(postIndex, new THREE.Color(clan.color).multiplyScalar(0.55));
        postIndex += 1;
      }
      const next = points[(index + 1) % samples];
      if (!point || !next || index === gateIndex) continue;
      for (const height of [0.43, 0.93]) {
        if (placeFenceRail(rails, railIndex, point, next, height, new THREE.Color('#ffffff'))) railIndex += 1;
      }
      obstacles.push({
        type: 'segment', kind: 'fence', x1: point.x, z1: point.z, x2: next.x, z2: next.z,
        radius: 0.13, y: Math.min(point.y, next.y), height: 1.08, clanId: clan.id
      });
    }

    if (gateA && gateB) {
      const length = Math.hypot(gateB.x - gateA.x, gateB.z - gateA.z);
      const pivot = new THREE.Group();
      pivot.name = `${clan.name} usable timber gate`;
      pivot.position.set(gateA.x, gateA.y, gateA.z);
      const direction = new THREE.Vector3(gateB.x - gateA.x, gateB.y - gateA.y, gateB.z - gateA.z);
      const closedYaw = -Math.atan2(direction.z, direction.x);
      pivot.rotation.y = closedYaw;
      const leaf = new THREE.Group();
      leaf.position.y = 0.05;
      const gateRailMaterial = new THREE.MeshStandardMaterial({ color: '#76563b', roughness: 0.96 });
      for (const height of [0.43, 0.93]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 0.14), gateRailMaterial);
        rail.position.set(length / 2, height, 0);
        rail.castShadow = true;
        leaf.add(rail);
      }
      for (let stake = 0; stake < 5; stake += 1) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.03, 5), gateRailMaterial);
        post.position.set(0.08 + (length - 0.16) * stake / 4, 0.57, 0);
        post.castShadow = true;
        leaf.add(post);
      }
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.17), new THREE.MeshStandardMaterial({ color: clan.accent, roughness: 0.9 }));
      tie.position.set(length * 0.76, 0.68, 0.08);
      leaf.add(tie);
      pivot.add(leaf);
      scene.add(pivot);
      const centerX = (gateA.x + gateB.x) / 2;
      const centerZ = (gateA.z + gateB.z) / 2;
      const obstacle = {
        type: 'segment', kind: 'gate', x1: gateA.x, z1: gateA.z, x2: gateB.x, z2: gateB.z,
        radius: 0.14, y: Math.min(gateA.y, gateB.y), height: 1.08, clanId: clan.id, enabled: true
      };
      gates.push({ clan, group: pivot, opened: false, closedYaw, x: centerX, z: centerZ, obstacle });
      obstacles.push(obstacle);
    }
  }
  posts.count = postIndex;
  rails.count = railIndex;
  posts.computeBoundingSphere();
  rails.computeBoundingSphere();
  if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
  if (rails.instanceColor) rails.instanceColor.needsUpdate = true;
  scene.add(posts, rails);
  return { gates, obstacles, posts, rails };
}

function addBox(group, geometry, material, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function addBeam(group, from, to, radius, material) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius, direction.length(), 5), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function buildSite(site, group, materials, cropInstances) {
  const { wood, paleWood, darkWood, soil, leaf, clay, shell, net, redEarth, hide } = materials;
  const box = (w, h, d, x, y, z, material = wood, rotation = [0, 0, 0]) => addBox(group, new THREE.BoxGeometry(w, h, d), material, [x, y, z], rotation);
  const plank = new THREE.BoxGeometry(1.25, 0.13, 0.74);
  const post = new THREE.CylinderGeometry(0.04, 0.055, 0.94, 5);

  if (site.visual === 'wayfinder') {
    for (const x of [-0.45, 0.45]) for (const z of [-0.26, 0.26]) {
      addBox(group, post, darkWood, [x, 0.43, z]);
    }
    addBox(group, plank, paleWood, [0, 0.9, 0]);
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.38), new THREE.MeshStandardMaterial({ color: '#c9b98f', roughness: 1, side: THREE.DoubleSide }));
    chart.position.set(0, 0.975, 0);
    chart.rotation.x = -Math.PI / 2;
    group.add(chart);
    addBeam(group, [-0.17, 0.99, -0.09], [0.2, 0.99, 0.12], 0.018, shell);
  } else if (site.visual === 'fishery') {
    for (const x of [-0.78, 0.78]) addBeam(group, [x, 0, -0.08], [x, 1.48, -0.08], 0.065, darkWood);
    addBeam(group, [-0.86, 1.36, -0.08], [0.86, 1.36, -0.08], 0.055, paleWood);
    const hangingNet = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.72, 4, 3), net);
    hangingNet.position.set(0, 0.91, 0.0);
    group.add(hangingNet);
    for (let index = 0; index < 3; index += 1) {
      const fish = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), index % 2 ? paleWood : shell);
      fish.scale.set(0.56, 0.44, 1.45);
      fish.position.set(-0.42 + index * 0.42, 1.1, -0.015);
      group.add(fish);
    }
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.19, 0.32, 8, 1, true), paleWood);
    basket.position.set(1.03, 0.17, 0.38);
    group.add(basket);
  } else if (site.visual === 'shellcraft') {
    box(0.95, 0.12, 0.58, 0, 0.65, 0, paleWood);
    for (const x of [-0.32, 0.32]) for (const z of [-0.18, 0.18]) addBeam(group, [x, 0.03, z], [x, 0.61, z], 0.035, darkWood);
    for (let index = 0; index < 5; index += 1) {
      const shellProp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 6), shell);
      shellProp.position.set(-0.3 + (index % 3) * 0.28, 0.78, -0.13 + Math.floor(index / 3) * 0.22);
      shellProp.rotation.x = Math.PI;
      group.add(shellProp);
    }
  } else if (site.visual === 'spring') {
    for (const x of [-0.66, 0.66]) {
      addBeam(group, [x, 0, -0.34], [x * 0.72, 1.5, -0.34], 0.045, darkWood);
      addBeam(group, [x, 0, 0.32], [x * 0.72, 1.5, 0.32], 0.045, darkWood);
    }
    addBeam(group, [-0.52, 1.36, 0], [0.52, 1.36, 0], 0.05, paleWood);
    const catchment = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.5, 4), leaf);
    catchment.position.set(0, 1.38, 0);
    catchment.rotation.y = Math.PI / 4;
    catchment.scale.set(1, 0.18, 0.74);
    group.add(catchment);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 9), clay);
    pot.position.set(0.86, 0.22, 0.38);
    group.add(pot);
  } else if (site.visual === 'garden' || site.visual === 'herbs') {
    const bedCount = site.visual === 'garden' ? 3 : 2;
    for (let bed = 0; bed < bedCount; bed += 1) {
      const x = (bed - (bedCount - 1) / 2) * 0.82;
      box(0.68, 0.13, 1.2, x, 0.13, 0, paleWood);
      box(0.54, 0.065, 1.02, x, 0.22, 0, soil);
      for (let crop = 0; crop < 6; crop += 1) {
        const cropX = x + (crop % 2 ? 0.13 : -0.13);
        const cropZ = (Math.floor(crop / 2) - 1) * 0.28;
        cropInstances.push({ x: group.position.x + cropX, y: group.position.y + 0.31 + (crop % 3) * 0.015, z: group.position.z + cropZ, scale: site.visual === 'garden' ? 1 : 0.72, material: leaf });
      }
    }
    if (site.visual === 'herbs') {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.27, 8, 1, true), paleWood);
      basket.position.set(1.0, 0.17, 0.32);
      group.add(basket);
    }
  } else if (site.visual === 'hunt') {
    for (const x of [-0.62, 0.62]) addBeam(group, [x, 0, -0.12], [x, 1.46, -0.12], 0.05, darkWood);
    addBeam(group, [-0.72, 1.34, -0.12], [0.72, 1.34, -0.12], 0.045, paleWood);
    const hideRack = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.68), hide);
    hideRack.position.set(0, 0.89, -0.1);
    group.add(hideRack);
    addBeam(group, [-0.16, 0.02, 0.45], [0.46, 1.16, 0.45], 0.035, paleWood);
    addBeam(group, [0.05, 0.02, 0.5], [0.67, 1.15, 0.5], 0.028, darkWood);
  } else if (site.visual === 'flint') {
    box(0.92, 0.12, 0.64, 0, 0.35, 0, darkWood);
    for (const x of [-0.34, 0.34]) addBeam(group, [x, 0, -0.18], [x, 0.32, -0.18], 0.035, paleWood);
    for (let index = 0; index < 4; index += 1) {
      const flint = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), index % 2 ? darkWood : redEarth);
      flint.scale.set(1, 0.75, 0.72);
      flint.position.set(-0.27 + index * 0.17, 0.53, 0.03);
      group.add(flint);
    }
  } else if (site.visual === 'coop') {
    box(1.25, 0.76, 0.88, 0, 0.43, 0, paleWood);
    const roofA = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.11, 1.02), darkWood);
    roofA.position.set(-0.24, 0.93, 0);
    roofA.rotation.z = -0.48;
    group.add(roofA);
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.11, 1.02), darkWood);
    roofB.position.set(0.24, 0.93, 0);
    roofB.rotation.z = 0.48;
    group.add(roofB);
    const doorway = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), new THREE.MeshStandardMaterial({ color: '#34291e', side: THREE.DoubleSide }));
    doorway.position.set(0, 0.36, 0.45);
    group.add(doorway);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.72), paleWood);
    ramp.position.set(0, 0.12, 0.79);
    ramp.rotation.x = 0.22;
    group.add(ramp);
    box(0.62, 0.13, 0.24, 0.87, 0.13, 0.42, clay);
  }
}

function createWorksiteSign(group, site) {
  if (typeof document === 'undefined') return null;
  const clan = ISLAND_CLANS.find((entry) => entry.id === site.clanId);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 88;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = 'rgba(13, 31, 29, 0.9)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = clan?.color || '#c7d9c9';
  context.lineWidth = 5;
  context.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#f2f1df';
  context.font = '600 25px system-ui, sans-serif';
  context.fillText(site.title.toUpperCase(), canvas.width / 2, 34, canvas.width - 24);
  context.fillStyle = clan?.color || '#c7d9c9';
  context.font = '500 15px system-ui, sans-serif';
  context.fillText(site.activity.toUpperCase(), canvas.width / 2, 65, canvas.width - 24);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sign.name = `${site.title} activity sign`;
  sign.position.set(0, 2.28, 0.08);
  sign.scale.set(2.05, 0.57, 1);
  group.add(sign);
  return sign;
}

function createWorksites(scene, heightAt) {
  const materials = {
    wood: new THREE.MeshStandardMaterial({ color: '#79563e', roughness: 0.95 }),
    paleWood: new THREE.MeshStandardMaterial({ color: '#a6855d', roughness: 0.94 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#4e4031', roughness: 0.97 }),
    soil: new THREE.MeshStandardMaterial({ color: '#564b36', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#6d9250', roughness: 0.94, side: THREE.DoubleSide }),
    clay: new THREE.MeshStandardMaterial({ color: '#ad7755', roughness: 0.92 }),
    shell: new THREE.MeshStandardMaterial({ color: '#dfc3a0', roughness: 0.72 }),
    net: new THREE.MeshStandardMaterial({ color: '#a6a276', roughness: 0.96, wireframe: true, transparent: true, opacity: 0.76, side: THREE.DoubleSide }),
    redEarth: new THREE.MeshStandardMaterial({ color: '#554c42', roughness: 0.86 }),
    hide: new THREE.MeshStandardMaterial({ color: '#a46e4f', roughness: 0.98, side: THREE.DoubleSide })
  };
  const cropInstances = [];
  for (const site of CLAN_WORKSITES) {
    const y = heightAt(site.x, site.z);
    if (!Number.isFinite(y) || y < 0) continue;
    const group = new THREE.Group();
    group.name = `${site.title} · ${site.clanId} worksite`;
    group.position.set(site.x, y + 0.035, site.z);
    buildSite(site, group, materials, cropInstances);
    createWorksiteSign(group, site);
    scene.add(group);
  }
  if (cropInstances.length) {
    const crops = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.46, 5), materials.leaf, cropInstances.length);
    crops.name = 'terraced garden and herb crops';
    crops.castShadow = false;
    crops.receiveShadow = false;
    const dummy = new THREE.Object3D();
    cropInstances.forEach((crop, index) => {
      dummy.position.set(crop.x, crop.y, crop.z);
      dummy.rotation.set(0, index * 1.7, 0.12 * (index % 3 - 1));
      dummy.scale.setScalar(crop.scale);
      dummy.updateMatrix();
      crops.setMatrixAt(index, dummy.matrix);
    });
    crops.computeBoundingSphere();
    scene.add(crops);
  }
}

export function createClanActivityVisuals(scene, heightAt) {
  const fences = createTerritoryFences(scene, heightAt);
  createWorksites(scene, heightAt);
  return { ...fences, worksites: CLAN_WORKSITES };
}
