import { fbm, islandBiomeAt, islandHeightAt } from './noise.js';
import { LANDMARKS } from './landmarks.js';

export function normalizeSeed(seed) {
  if (Number.isFinite(Number(seed))) return Number(seed) >>> 0;
  let value = 2166136261;
  for (const character of String(seed)) value = Math.imul(value ^ character.charCodeAt(0), 16777619) >>> 0;
  return value >>> 0;
}

export function splitmix32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x9e3779b9) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
    value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
    return (value ^ (value >>> 15)) >>> 0;
  };
}

export function xoshiro128ss(seed) {
  const split = splitmix32(normalizeSeed(seed));
  const state = new Uint32Array([split(), split(), split(), split()]);
  if (state.every((value) => value === 0)) state[0] = 1;
  const rotl = (value, count) => (value << count) | (value >>> (32 - count));
  return {
    uint32() {
      const result = Math.imul(rotl(Math.imul(state[1], 5) >>> 0, 7), 9) >>> 0;
      const t = state[1] << 9;
      state[2] ^= state[0]; state[3] ^= state[1]; state[1] ^= state[2]; state[0] ^= state[3]; state[2] ^= t; state[3] = rotl(state[3], 11) >>> 0;
      return result >>> 0;
    },
    next() { return this.uint32() / 0x100000000; },
    state: () => Array.from(state)
  };
}

function stableSerialize(value) {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function stableHash(value) {
  const text = stableSerialize(value);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function fairnessReport(seed = 41041) {
  const numericSeed = normalizeSeed(seed);
  const freshwater = { x: 50, z: 70 };
  const spawn = { x: 0, z: 235 };
  const resourceClusters = [
    { x: -80, z: 60 }, { x: 94, z: 112 }, { x: 136, z: -38 }, { x: -145, z: -80 }
  ].filter((point) => islandHeightAt(point.x, point.z, numericSeed) > 1.5).length;
  const summitHeight = islandHeightAt(0, 0, numericSeed);
  const signalHeight = islandHeightAt(-45, 160, numericSeed);
  const signalSlope = Math.max(Math.abs(islandHeightAt(-44, 160, numericSeed) - signalHeight), Math.abs(islandHeightAt(-46, 160, numericSeed) - signalHeight), Math.abs(islandHeightAt(-45, 161, numericSeed) - signalHeight), Math.abs(islandHeightAt(-45, 159, numericSeed) - signalHeight));
  const issues = [];
  if (Math.hypot(freshwater.x - spawn.x, freshwater.z - spawn.z) > 400) issues.push('freshwater-too-far');
  if (resourceClusters < 3) issues.push('resource-clusters');
  if (summitHeight < 30) issues.push('summit-unreachable');
  if (signalHeight < 1 || signalSlope > 1.2) issues.push('signal-site');
  if (islandHeightAt(spawn.x, spawn.z, numericSeed) < 0.6) issues.push('spawn-flooded');
  const satelliteHeight = islandHeightAt(-323, 38, numericSeed);
  if (satelliteHeight < 2.2) issues.push('satellite-islet-missing');
  return { valid: issues.length === 0, issues, freshwater, resourceClusters, summitHeight: Number(summitHeight.toFixed(3)), signalSite: { x: -45, z: 160, slope: Number(signalSlope.toFixed(3)) }, satelliteIslet: { x: -323, z: 38, height: Number(satelliteHeight.toFixed(3)) }, spawn };
}

export function generateWorldSummary(seed = 41041, grid = 48) {
  const numericSeed = normalizeSeed(seed);
  const biomeCounts = { 'coral-beach': 0, 'palm-jungle': 0, 'highland-cliff': 0, 'volcano-peak': 0, 'hidden-lagoon': 0, ocean: 0 };
  let minimum = Infinity;
  let maximum = -Infinity;
  let total = 0;
  let land = 0;
  for (let xi = 0; xi < grid; xi += 1) {
    for (let zi = 0; zi < grid; zi += 1) {
      const x = -360 + (xi / (grid - 1)) * 720;
      const z = -360 + (zi / (grid - 1)) * 720;
      const height = islandHeightAt(x, z, numericSeed);
      minimum = Math.min(minimum, height);
      maximum = Math.max(maximum, height);
      total += height;
      if (height <= 0) biomeCounts.ocean += 1;
      else { biomeCounts[islandBiomeAt(x, z, numericSeed)] += 1; land += 1; }
    }
  }
  const biomes = Object.fromEntries(Object.entries(biomeCounts).map(([name, amount]) => [name, Number((amount / (grid * grid) * 100).toFixed(2))]));
  const landmarks = LANDMARKS.map(({ id, name, x, z }) => ({ id, name, x, z, height: Number(islandHeightAt(x, z, numericSeed).toFixed(2)) }));
  const fairness = fairnessReport(numericSeed);
  const rng = xoshiro128ss(numericSeed);
  const vector = Array.from({ length: 5 }, () => rng.uint32());
  const summary = {
    seed: numericSeed,
    grid,
    minHeight: Number(minimum.toFixed(3)),
    maxHeight: Number(maximum.toFixed(3)),
    meanHeight: Number((total / (grid * grid)).toFixed(3)),
    landPercent: Number((land / (grid * grid) * 100).toFixed(2)),
    biomes,
    landmarks,
    fairness,
    prngVector: vector
  };
  const hashSource = {
    seed: numericSeed,
    grid,
    minHeightMilli: Math.round(minimum * 1000),
    maxHeightMilli: Math.round(maximum * 1000),
    meanHeightMilli: Math.round(total / (grid * grid) * 1000),
    landCells: land,
    biomeCounts,
    landmarks: landmarks.map((item) => ({ id: item.id, name: item.name, x: item.x, z: item.z, heightCenti: Math.round(item.height * 100) })),
    fairness: { valid: fairness.valid, issues: fairness.issues, freshwater: fairness.freshwater, resourceClusters: fairness.resourceClusters, summitHeightMilli: Math.round(fairness.summitHeight * 1000), signalSite: { x: fairness.signalSite.x, z: fairness.signalSite.z, slopeMilli: Math.round(fairness.signalSite.slope * 1000) }, satelliteIslet: { x: fairness.satelliteIslet.x, z: fairness.satelliteIslet.z, heightMilli: Math.round(fairness.satelliteIslet.height * 1000) }, spawn: fairness.spawn },
    prngVector: vector
  };
  summary.hash = stableHash(hashSource);
  return summary;
}

export function heightfieldAt(seed, x, z) { return islandHeightAt(x, z, normalizeSeed(seed)); }
export function weatherNoiseAt(seed, x, z, time) { return fbm(x * 0.02 + time * 0.001, z * 0.02, 4, normalizeSeed(seed) + 77); }

export function goldenSeedVector() {
  const random = xoshiro128ss(41041);
  return { seed: 41041, prng: Array.from({ length: 5 }, () => random.uint32()), hash: generateWorldSummary(41041, 24).hash };
}
