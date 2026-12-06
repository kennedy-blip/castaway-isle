import * as THREE from 'three';

// These coordinates sit on the rendered heightfield's 3.203 m vertex grid so
// the lip can be carved cleanly instead of straddling two unrelated triangles.
export const WATERFALL_SITE = Object.freeze({
  x: -60.859375,
  crestZ: -99.296875,
  lipZ: -102.5,
  plungeZ: -112.109375,
  width: 6.6,
  poolRadius: 3.35
});

export const WATERFALL_AUDIO_POSITION = Object.freeze({ x: WATERFALL_SITE.x, y: 40.7, z: WATERFALL_SITE.lipZ });

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function sampleWaterfallProfile(heightAt, site = WATERFALL_SITE) {
  const crest = Number(heightAt(site.x, site.crestZ));
  const plunge = Number(heightAt(site.x, site.plungeZ));
  if (!Number.isFinite(crest) || !Number.isFinite(plunge)) return null;
  return {
    ...site,
    crestHeight: crest,
    plungeHeight: plunge,
    fallHeight: Math.max(0, crest - plunge)
  };
}

/** Cut a narrow bed into the heightfield to expose a real rock lip and plunge basin. */
export function carveWaterfallChannel(geometry, heightAt, site = WATERFALL_SITE) {
  const position = geometry?.attributes?.position;
  if (!position || typeof heightAt !== 'function') return { carvedVertices: 0, profile: null };
  const originalProfile = sampleWaterfallProfile(heightAt, site);
  if (!originalProfile) return { carvedVertices: 0, profile: null };
  const step = Number(geometry.userData?.step) || 3.2;
  const coreRadius = site.width * 0.5;
  const bankRadius = coreRadius + step * 0.68;
  const channelFloor = originalProfile.plungeHeight - 0.34;
  const poolFloor = originalProfile.plungeHeight - 0.76;
  let carvedVertices = 0;

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const currentY = position.getY(index);
    let targetY = currentY;
    const along = (z - site.lipZ) / (site.plungeZ - site.lipZ);
    const across = Math.abs(x - site.x);

    if (along >= 0 && along <= 1) {
      const bank = 1 - smoothstep(coreRadius, bankRadius, across);
      if (bank > 0) targetY = Math.min(targetY, currentY + (channelFloor - currentY) * bank);
    }

    const poolDistance = Math.hypot(x - site.x, z - site.plungeZ);
    const poolWeight = 1 - smoothstep(site.poolRadius * 0.58, site.poolRadius * 1.25, poolDistance);
    if (poolWeight > 0) targetY = Math.min(targetY, currentY + (poolFloor - currentY) * poolWeight);

    if (targetY < currentY - 1e-5) {
      position.setY(index, targetY);
      carvedVertices += 1;
    }
  }

  if (carvedVertices) {
    position.needsUpdate = true;
    geometry.computeVertexNormals?.();
    geometry.computeBoundingSphere?.();
  }
  return { carvedVertices, profile: originalProfile };
}

function createCliffFace(width, height, seed = 41041) {
  const geometry = new THREE.PlaneGeometry(width, height, 12, 10);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const roughness = Math.sin(x * 2.1 + seed * 0.01) * 0.13 + Math.cos(y * 1.7 - seed * 0.02) * 0.1;
    position.setZ(index, roughness);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function createWaterMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#8bded7',
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFallTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFallTime;\nvarying vec3 vFallLocal;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vFallLocal = position;
transformed.x += sin(position.y * 2.7 - uFallTime * 4.4 + position.x * 0.8) * 0.045;
transformed.z += cos(position.y * 3.6 - uFallTime * 5.8) * 0.025;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFallTime;\nvarying vec3 vFallLocal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float streak = 0.5 + 0.5 * sin(vFallLocal.y * 15.0 - uFallTime * 8.0 + vFallLocal.x * 1.8);
diffuseColor.rgb *= 0.88 + streak * 0.24;`);
    material.userData.fallShader = shader;
  };
  material.customProgramCacheKey = () => 'castaway-waterfall-ribbon-v2';
  return material;
}

function createOutflowGeometry(route, heightAt, startLevel, endLevel, width = 1.55, segments = 72) {
  const curve = new THREE.CatmullRomCurve3(route.map((point) => new THREE.Vector3(point.x, 0, point.z)), false, 'centripetal');
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let index = 0; index <= segments; index += 1) {
    const along = index / segments;
    const point = curve.getPointAt(along);
    const tangent = curve.getTangentAt(along);
    const sideX = tangent.z;
    const sideZ = -tangent.x;
    const sideLength = Math.hypot(sideX, sideZ) || 1;
    const halfWidth = width * (0.57 - along * 0.08);
    const centerLevel = Math.max(
      Number(heightAt(point.x, point.z)) + 0.14,
      THREE.MathUtils.lerp(startLevel, endLevel, along)
    );
    for (const direction of [-1, 1]) {
      const x = point.x + sideX / sideLength * halfWidth * direction;
      const z = point.z + sideZ / sideLength * halfWidth * direction;
      const edgeGround = Number(heightAt(x, z));
      const y = Math.max(centerLevel, Number.isFinite(edgeGround) ? edgeGround + 0.1 : centerLevel);
      positions.push(x, y, z);
      uvs.push(direction < 0 ? 0 : 1, along * 12);
    }
    if (index < segments) {
      const base = index * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function makeRock(scene, x, y, z, size, color, index) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1, index % 2),
    new THREE.MeshStandardMaterial({ color, roughness: 0.98, flatShading: true })
  );
  rock.position.set(x, y, z);
  rock.scale.set(size[0], size[1], size[2]);
  rock.rotation.set(index * 0.12, index * 0.73, index * 0.09);
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
  return rock;
}

export function createWaterfallVisuals(scene, heightAt, { site = WATERFALL_SITE, spring = null } = {}) {
  const profile = sampleWaterfallProfile(heightAt, site);
  if (!profile || profile.fallHeight < 1.2) return null;
  const group = new THREE.Group();
  group.name = 'Veilwater stepped cascade and plunge pool';
  const cliffCenterY = (profile.crestHeight + profile.plungeHeight) / 2;
  const cliffHeight = Math.max(1.6, profile.fallHeight + 0.5);
  const cliff = new THREE.Mesh(createCliffFace(profile.width + 1.6, cliffHeight),
    new THREE.MeshStandardMaterial({ color: '#555e59', roughness: 0.98, flatShading: true, side: THREE.DoubleSide }));
  cliff.name = 'jointed volcanic rock face behind the cascade';
  cliff.position.set(profile.x, cliffCenterY, profile.lipZ - 0.12);
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  group.add(cliff);

  const waterMaterial = createWaterMaterial();
  const mainSheet = new THREE.Mesh(new THREE.PlaneGeometry(profile.width, profile.fallHeight, 30, 28), waterMaterial);
  mainSheet.name = 'falling water curtain';
  mainSheet.position.set(profile.x, cliffCenterY, profile.lipZ + 0.08);
  mainSheet.renderOrder = 3;
  group.add(mainSheet);

  const sideSheet = new THREE.Mesh(new THREE.PlaneGeometry(profile.width * 0.42, profile.fallHeight * 0.56, 18, 16), waterMaterial);
  sideSheet.name = 'broken side stream over the rock lip';
  sideSheet.position.set(profile.x + profile.width * 0.29, profile.crestHeight - profile.fallHeight * 0.66, profile.lipZ + 0.12);
  sideSheet.rotation.z = -0.08;
  sideSheet.renderOrder = 3;
  group.add(sideSheet);

  const upperStartZ = profile.crestZ + 1.05;
  const upperEndZ = profile.crestZ + 0.08;
  const upperRun = new THREE.Mesh(createOutflowGeometry([
    { x: profile.x, z: upperStartZ },
    { x: profile.x, z: (upperStartZ + upperEndZ) / 2 },
    { x: profile.x, z: upperEndZ }
  ], heightAt, Number(heightAt(profile.x, upperStartZ)) + 0.14, Number(heightAt(profile.x, upperEndZ)) + 0.14, profile.width * 0.72, 18), waterMaterial);
  upperRun.name = 'shallow stream above the lip';
  upperRun.renderOrder = 2;
  group.add(upperRun);

  const poolLevel = Number(heightAt(profile.x, profile.plungeZ)) + 0.2;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(profile.poolRadius, 44),
    new THREE.MeshPhysicalMaterial({ color: '#328e91', roughness: 0.18, metalness: 0.03, clearcoat: 0.86, transparent: true, opacity: 0.76, side: THREE.DoubleSide, depthWrite: false }));
  pool.name = 'clear plunge pool at the waterfall foot';
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(1.35, 0.78, 1);
  pool.position.set(profile.x, poolLevel, profile.plungeZ);
  pool.renderOrder = 2;
  group.add(pool);

  const springSite = spring || { x: -101, z: -134, waterLevel: Number(heightAt(-101, -134)) + 0.84 };
  const flowRoute = [
    { x: profile.x, z: profile.plungeZ },
    { x: profile.x - 10.4, z: profile.plungeZ - 5.1 },
    { x: springSite.x + 12, z: springSite.z + 7.5 },
    { x: springSite.x, z: springSite.z }
  ];
  const outflow = new THREE.Mesh(
    createOutflowGeometry(flowRoute, heightAt, poolLevel, Number(springSite.waterLevel), 1.55, 72),
    waterMaterial
  );
  outflow.name = 'clear outflow from the falls to Veilwater Spring';
  outflow.renderOrder = 2;
  group.add(outflow);

  const stones = [];
  const stoneColors = ['#666d65', '#7d7766', '#4f5d5c'];
  for (let index = 0; index < 20; index += 1) {
    const angle = index / 20 * Math.PI * 2;
    const radius = profile.poolRadius * (1.02 + (index % 3) * 0.12);
    const x = profile.x + Math.cos(angle) * radius * 1.05;
    const z = profile.plungeZ + Math.sin(angle) * radius * 0.78;
    const y = Number(heightAt(x, z));
    if (!Number.isFinite(y)) continue;
    stones.push(makeRock(scene, x, y + 0.08, z, [0.44 + (index % 3) * 0.15, 0.3 + (index % 2) * 0.12, 0.42 + (index % 4) * 0.08], stoneColors[index % stoneColors.length], index));
  }

  const mistCount = 22;
  const mistMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 7, 5),
    new THREE.MeshBasicMaterial({ color: '#d9f5ed', transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false }), mistCount);
  mistMesh.name = 'fine spray drifting above the plunge pool';
  mistMesh.castShadow = false;
  mistMesh.receiveShadow = false;
  mistMesh.frustumCulled = false;
  const mist = Array.from({ length: mistCount }, (_, index) => ({
    phase: index * 2.399,
    radius: 0.35 + (index % 6) * 0.32,
    height: 0.22 + (index % 5) * 0.24,
    scale: 0.45 + (index % 4) * 0.15
  }));
  group.add(mistMesh);
  const light = new THREE.PointLight('#8dded5', 0.34, 16, 2);
  light.position.set(profile.x, poolLevel + 2.2, profile.plungeZ);
  group.add(light);
  scene.add(group);
  const waterfall = {
    group, profile, mainSheet, sideSheet, upperRun, pool, poolLevel, outflow, flowRoute,
    springSite, mist, mistMesh, mistDummy: new THREE.Object3D(), light, time: 0, shaderTime: 0, stones
  };
  updateWaterfallVisuals(waterfall, 0);
  return waterfall;
}

export function updateWaterfallVisuals(waterfall, elapsed, { reducedMotion = false, reduceFlashes = false } = {}) {
  if (!waterfall) return;
  const time = Number(elapsed) || 0;
  const shaderTime = reducedMotion ? 0 : time;
  waterfall.time = time;
  waterfall.shaderTime = shaderTime;
  const shader = waterfall.mainSheet.material.userData.fallShader;
  if (shader?.uniforms?.uFallTime) shader.uniforms.uFallTime.value = shaderTime;
  const dummy = waterfall.mistDummy;
  waterfall.mist.forEach((particle, index) => {
    const phase = reducedMotion ? particle.phase : particle.phase + time * 0.8;
    dummy.position.set(
      waterfall.profile.x + Math.cos(phase) * particle.radius,
      waterfall.poolLevel + 0.22 + particle.height + (reducedMotion ? 0 : Math.sin(time * 1.4 + particle.phase) * 0.12),
      waterfall.profile.plungeZ + Math.sin(phase) * particle.radius * 0.72
    );
    const scale = particle.scale * (0.8 + Math.sin(phase * 2) * 0.12);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    waterfall.mistMesh.setMatrixAt(index, dummy.matrix);
  });
  waterfall.mistMesh.instanceMatrix.needsUpdate = true;
  waterfall.light.intensity = reduceFlashes ? 0.28 : reducedMotion ? 0.25 : 0.28 + Math.abs(Math.sin(time * 1.7)) * 0.08;
}
