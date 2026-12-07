import * as THREE from 'three';
import { islandBiomeAt, islandHeightAt, fbm } from './noise.js';

const palette = {
  wet: new THREE.Color('#53655a'),
  sand: new THREE.Color('#d8bd86'),
  beach: new THREE.Color('#bea779'),
  jungle: new THREE.Color('#32604b'),
  grass: new THREE.Color('#688654'),
  cliff: new THREE.Color('#777b70'),
  rock: new THREE.Color('#555d5a'),
  volcanic: new THREE.Color('#333d3b')
};

function colorFor(x, z, height, slope, seed) {
  const grit = (fbm(x * 0.09, z * 0.09, 2, seed + 500) + 1) * 0.035;
  let color;
  if (height < 0.65) color = palette.wet;
  else if (height < 3.5) color = palette.sand;
  else if (height < 7) color = palette.beach;
  else if (height > 54) color = palette.volcanic;
  else if (slope > 0.72 || height > 34) color = palette.cliff;
  else if (height > 22) color = palette.grass;
  else color = palette.jungle;
  const variation = 0.92 + grit + (fbm(x * 0.037, z * 0.037, 3, seed + 90) + 1) * 0.045;
  return color.clone().multiplyScalar(variation);
}

function latticeValue(x, y, seed) {
  let hash = Math.imul(x ^ seed, 0x45d9f3b);
  hash = Math.imul(hash ^ y, 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return hash / 0xffffffff * 2 - 1;
}

function tileableValueNoise(u, v, frequency, seed) {
  const x = u * frequency;
  const y = v * frequency;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = (x0 + 1) % frequency;
  const y1 = (y0 + 1) % frequency;
  const smooth = (value) => value * value * value * (value * (value * 6 - 15) + 10);
  const sx = smooth(x - x0);
  const sy = smooth(y - y0);
  const top = THREE.MathUtils.lerp(latticeValue(x0, y0, seed), latticeValue(x1, y0, seed), sx);
  const bottom = THREE.MathUtils.lerp(latticeValue(x0, y1, seed), latticeValue(x1, y1, seed), sx);
  return THREE.MathUtils.lerp(top, bottom, sy);
}

function tileableFractalNoise(u, v, seed) {
  let amplitude = 1;
  let total = 0;
  let weight = 0;
  for (let octave = 0; octave < 6; octave += 1) {
    total += tileableValueNoise(u, v, 4 << octave, seed + octave * 1013) * amplitude;
    weight += amplitude;
    amplitude *= 0.52;
  }
  return total / weight;
}

function createTerrainDetailMaps(seed) {
  const size = 256;
  const albedo = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const normal = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(size * size * 4);
  const phase = (seed >>> 0) % 991;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const broad = tileableFractalNoise(u, v, phase + 701);
      const grain = tileableFractalNoise(u, v, phase + 1901);
      const height = 0.5 + broad * 0.065 + grain * 0.018;
      const index = (y * size + x) * 4;
      const luminance = Math.round(235 + broad * 11 + grain * 5);
      albedo[index] = Math.min(255, luminance + 3);
      albedo[index + 1] = luminance;
      albedo[index + 2] = Math.max(0, luminance - 5);
      albedo[index + 3] = 255;
      const surfaceRoughness = Math.round(Math.max(208, Math.min(255, 239 + broad * 6 + grain * 10)));
      roughness[index] = surfaceRoughness;
      roughness[index + 1] = surfaceRoughness;
      roughness[index + 2] = surfaceRoughness;
      roughness[index + 3] = 255;
      heights[y * size + x] = height;
    }
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const left = heights[y * size + (x + size - 1) % size];
      const right = heights[y * size + (x + 1) % size];
      const down = heights[((y + size - 1) % size) * size + x];
      const up = heights[((y + 1) % size) * size + x];
      const nx = -(right - left) * 4;
      const ny = -(up - down) * 4;
      const inverseLength = 1 / Math.hypot(nx, ny, 1);
      const index = (y * size + x) * 4;
      normal[index] = Math.round((nx * inverseLength * 0.5 + 0.5) * 255);
      normal[index + 1] = Math.round((ny * inverseLength * 0.5 + 0.5) * 255);
      normal[index + 2] = Math.round((inverseLength * 0.5 + 0.5) * 255);
      normal[index + 3] = 255;
    }
  }
  const makeTexture = (data, colorSpace = THREE.NoColorSpace) => {
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = colorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  };
  return {
    albedo: makeTexture(albedo, THREE.SRGBColorSpace),
    normal: makeTexture(normal),
    roughness: makeTexture(roughness)
  };
}

export function createTerrainGeometry(seed = 41, segments = 256, extent = 820) {
  const geometry = new THREE.PlaneGeometry(extent, extent, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(position.count * 3);
  const heights = new Float32Array(position.count);
  const step = extent / segments;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / 14, position.getZ(i) / 14);
  }
  uv.needsUpdate = true;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = islandHeightAt(x, z, seed);
    position.setY(i, height);
    heights[i] = height;
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let i = 0; i < position.count; i += 1) {
    const slope = 1 - Math.max(0, normal.getY(i));
    const c = colorFor(position.getX(i), position.getZ(i), heights[i], slope, seed);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.userData = { extent, step, seed, segments };
  return geometry;
}

export function flattenTerrainPads(geometry, pads, { flatRadius = 3.2, blendRadius = 7.6 } = {}) {
  const position = geometry?.attributes?.position;
  if (!position || !Array.isArray(pads) || pads.length === 0) return false;
  const flat = Math.max(0.5, Number(flatRadius) || 3.2);
  const blend = Math.max(flat + 0.5, Number(blendRadius) || 7.6);
  const centers = pads.filter((pad) => Number.isFinite(pad?.x) && Number.isFinite(pad?.z)).map((pad) => ({
    x: pad.x,
    z: pad.z,
    y: Number.isFinite(pad.y) ? pad.y : terrainSurfaceHeightAt(geometry, pad.x, pad.z)
  })).filter((pad) => Number.isFinite(pad.y));
  if (!centers.length) return false;

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    let nearest = null;
    let nearestDistance = Infinity;
    let weightedHeight = 0;
    let totalWeight = 0;
    for (const center of centers) {
      const distance = Math.hypot(x - center.x, z - center.z);
      if (distance < nearestDistance) { nearest = center; nearestDistance = distance; }
      if (distance > blend) continue;
      const t = Math.max(0, Math.min(1, (blend - distance) / (blend - flat)));
      const weight = t * t * (3 - 2 * t);
      weightedHeight += center.y * weight;
      totalWeight += weight;
    }
    if (nearestDistance <= flat) {
      position.setY(index, nearest.y);
    } else if (totalWeight > 0) {
      const influence = Math.min(1, totalWeight);
      const target = weightedHeight / totalWeight;
      position.setY(index, THREE.MathUtils.lerp(position.getY(index), target, influence));
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  let color = geometry.attributes.color;
  if (!color || color.count !== position.count) {
    color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute('color', color);
  }
  const normal = geometry.attributes.normal;
  const seed = Number.isFinite(geometry.userData?.seed) ? geometry.userData.seed : 41;
  for (let index = 0; index < position.count; index += 1) {
    const surfaceColor = colorFor(position.getX(index), position.getZ(index), position.getY(index), 1 - Math.max(0, normal.getY(index)), seed);
    color.setXYZ(index, surfaceColor.r, surfaceColor.g, surfaceColor.b);
  }
  color.needsUpdate = true;
  geometry.computeBoundingSphere();
  return true;
}

export function terrainSurfaceHeightAt(geometry, x, z) {
  const { extent, step, seed, segments } = geometry?.userData || {};
  const fallbackSeed = Number.isFinite(seed) ? seed : 41;
  const position = geometry?.attributes?.position;
  if (!position || !Number.isFinite(extent) || !Number.isFinite(step) || !Number.isFinite(segments) || step <= 0 || segments < 1) {
    return islandHeightAt(x, z, fallbackSeed);
  }

  const halfExtent = extent / 2;
  if (x < -halfExtent || x > halfExtent || z < -halfExtent || z > halfExtent) return islandHeightAt(x, z, fallbackSeed);
  const gridX = (x + halfExtent) / step;
  const gridZ = (z + halfExtent) / step;
  const cellX = Math.min(segments - 1, Math.max(0, Math.floor(gridX)));
  const cellZ = Math.min(segments - 1, Math.max(0, Math.floor(gridZ)));
  const u = Math.min(1, Math.max(0, gridX - cellX));
  const v = Math.min(1, Math.max(0, gridZ - cellZ));
  const stride = segments + 1;
  const height = (column, row) => position.getY(row * stride + column);
  const h00 = height(cellX, cellZ);
  const h10 = height(cellX + 1, cellZ);
  const h01 = height(cellX, cellZ + 1);
  const h11 = height(cellX + 1, cellZ + 1);

  if (u + v <= 1) return h00 + u * (h10 - h00) + v * (h01 - h00);
  return (1 - u) * h01 + (u + v - 1) * h11 + (1 - v) * h10;
}

export function createTerrain(seed = 41) {
  const geometry = createTerrainGeometry(seed);
  const detail = createTerrainDetailMaps(seed);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detail.albedo,
    normalMap: detail.normal,
    roughnessMap: detail.roughness,
    roughness: 0.94,
    metalness: 0,
    flatShading: false
  });
  material.normalScale.set(0.12, 0.12);
  const terrain = new THREE.Mesh(geometry, material);
  terrain.name = 'island terrain';
  terrain.receiveShadow = true;
  terrain.castShadow = false;
  return terrain;
}

export { islandBiomeAt, islandHeightAt };
