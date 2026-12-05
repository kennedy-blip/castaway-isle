const U32 = 0x100000000;

export function hash32(value) {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

export function hash2(x, z, seed = 1) {
  const n = Math.imul(x | 0, 0x1f123bb5) ^ Math.imul(z | 0, 0x5f356495) ^ (seed | 0);
  return hash32(n) / U32;
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

export function valueNoise2(x, z, seed = 1) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return mix(mix(a, b, fx), mix(c, d, fx), fz) * 2 - 1;
}

export function fbm(x, z, octaves = 5, seed = 1, lacunarity = 2.02, gain = 0.5) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let frequency = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise2(x * frequency, z * frequency, seed + i * 1013) * amplitude;
    total += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return sum / total;
}

export function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function islandHeightAt(x, z, seed = 41) {
  const radius = 242;
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const shorelineNoise = fbm(Math.cos(angle) * 2.7 + 13, Math.sin(angle) * 2.7 - 7, 3, seed + 77) * 15;
  const warpedDist = dist + shorelineNoise;
  const coast = 1 - smoothstep(radius - 16, radius + 9, warpedDist);
  const radial = Math.max(0, 1 - Math.min(warpedDist, radius) / radius);
  const warpX = x + 12 * fbm(x * 0.013 + 17.3, z * 0.013, 3, seed + 19);
  const warpZ = z + 12 * fbm(x * 0.013, z * 0.013 - 9.1, 3, seed + 31);
  const broad = fbm(warpX * 0.012, warpZ * 0.012, 6, seed + 3);
  const ridge = 1 - Math.abs(fbm(x * 0.027, z * 0.027, 4, seed + 211));
  const mountainMask = smoothstep(0.08, 0.82, radial) * smoothstep(0.91, 0.52, dist / radius);
  const elevation = 5 + Math.pow(radial, 0.72) * (46 + broad * 18 + ridge * 34 * mountainMask);
  const seabed = -12 - Math.abs(fbm(x * 0.009, z * 0.009, 4, seed + 509)) * 24;
  const mainIsland = coast * elevation + (1 - coast) * seabed;
  const isletDistance = Math.hypot(x + 323, z - 38);
  const isletCoast = 1 - smoothstep(27, 43, isletDistance);
  const isletRadial = Math.max(0, 1 - Math.min(isletDistance, 37) / 37);
  const isletBroad = fbm((x + 323) * 0.042 + 7.1, (z - 38) * 0.042 - 4.6, 3, seed + 907);
  const isletRidge = 1 - Math.abs(fbm((x + 323) * 0.075, (z - 38) * 0.075, 2, seed + 919));
  const isletElevation = 2.2 + Math.pow(isletRadial, 0.72) * (13 + isletBroad * 3.4 + isletRidge * 2.2);
  const satelliteIslet = isletCoast * isletElevation + (1 - isletCoast) * seabed;
  return Math.max(mainIsland, satelliteIslet);
}

export function islandBiomeAt(x, z, seed = 41) {
  const height = islandHeightAt(x, z, seed);
  const moisture = fbm(x * 0.018 + 33, z * 0.018 - 14, 4, seed + 101);
  if (height < 2.2) return 'coral-beach';
  if (height > 57) return 'volcano-peak';
  if (height > 34) return 'highland-cliff';
  if (moisture > 0.31 && height < 27) return 'hidden-lagoon';
  return 'palm-jungle';
}
