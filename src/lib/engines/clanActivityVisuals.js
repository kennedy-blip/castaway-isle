import * as THREE from 'three';
import { CLAN_WORKSITES, ISLAND_CLANS } from './settlers.js';

const TAU = Math.PI * 2;

function makeBoundaryGround(heightAt, clan, angle, radius) {
  const desired = radius;
  for (const factor of [1, 0.94, 0.88, 0.82]) {
    const r = desired * factor;
    for (const offset of [0, -0.12, 0.12, -0.24, 0.24]) {
      const a = angle + offset;
      const x = clan.home.x + Math.cos(a) * r;
      const z = clan.home.z + Math.sin(a) * r;
      const y = heightAt(x, z);
      if (!Number.isFinite(y) || y < 1.1 || y > 54) continue;
      const slope = Math.max(
        Math.abs(heightAt(x + 1, z) - y), Math.abs(heightAt(x - 1, z) - y),
        Math.abs(heightAt(x, z + 1) - y), Math.abs(heightAt(x, z - 1) - y)
      );
      if (slope < 2.15) return { x, y, z, angle: a };
    }
  }
  return null;
}

function createTerritoryBoundaries(scene, heightAt) {
  const postCount = ISLAND_CLANS.length * 8;
  const postMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const clothMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, side: THREE.DoubleSide });
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.065, 1.1, 5), postMaterial, postCount);
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.48, 0.32), clothMaterial, postCount);
  posts.name = 'clan territory boundary stakes';
  flags.name = 'color-coded clan boundary ribbons';
  posts.castShadow = false;
  flags.castShadow = false;
  posts.frustumCulled = false;
  flags.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const lineGroups = [];
  let instance = 0;

  for (const clan of ISLAND_CLANS) {
    const boundaryPoints = [];
    for (let sample = 0; sample <= 64; sample += 1) {
      const angle = sample / 64 * TAU;
      const point = makeBoundaryGround(heightAt, clan, angle, clan.roamRadius);
      boundaryPoints.push(point);
      if (sample < 64 && point) {
        const next = makeBoundaryGround(heightAt, clan, (sample + 1) / 64 * TAU, clan.roamRadius);
        if (next) {
          const values = [point.x, point.y + 0.22, point.z, next.x, next.y + 0.22, next.z];
          lineGroups.push({ clanId: clan.id, color: clan.color, values });
        }
      }
    }

    for (let marker = 0; marker < 8; marker += 1) {
      const point = boundaryPoints[marker * 8];
      if (!point) continue;
      dummy.position.set(point.x, point.y + 0.55, point.z);
      dummy.rotation.set(0, point.angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      posts.setMatrixAt(instance, dummy.matrix);
      posts.setColorAt(instance, new THREE.Color(clan.color));
      dummy.position.set(point.x + Math.cos(point.angle) * 0.22, point.y + 0.96, point.z + Math.sin(point.angle) * 0.22);
      dummy.rotation.set(0, point.angle + Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flags.setMatrixAt(instance, dummy.matrix);
      flags.setColorAt(instance, new THREE.Color(clan.color));
      instance += 1;
    }
  }
  posts.count = instance;
  flags.count = instance;
  posts.computeBoundingSphere();
  flags.computeBoundingSphere();
  if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
  if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
  scene.add(posts, flags);

  for (const clan of ISLAND_CLANS) {
    const values = lineGroups.filter((group) => group.clanId === clan.id).flatMap((group) => group.values);
    if (!values.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
    const material = new THREE.LineDashedMaterial({ color: clan.color, dashSize: 2.2, gapSize: 1.55, transparent: true, opacity: 0.34, depthWrite: false });
    const line = new THREE.LineSegments(geometry, material);
    line.name = `${clan.name} marked territory boundary`;
    line.computeLineDistances();
    line.frustumCulled = false;
    scene.add(line);
  }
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
  createTerritoryBoundaries(scene, heightAt);
  createWorksites(scene, heightAt);
  return CLAN_WORKSITES;
}
