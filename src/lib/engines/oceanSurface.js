export const OCEAN_WAVES = Object.freeze([
  { amplitude: 0.56, wavelength: 25.4, direction: [0.82, 0.57], phase: 0.25 },
  { amplitude: 0.37, wavelength: 18.2, direction: [-0.33, 0.94], phase: 1.65 },
  { amplitude: 0.25, wavelength: 13.6, direction: [0.18, -0.98], phase: 2.4 },
  { amplitude: 0.18, wavelength: 36.8, direction: [-0.91, -0.42], phase: 4.2 },
  { amplitude: 0.13, wavelength: 10.8, direction: [0.98, 0.2], phase: 5.1 },
  { amplitude: 0.1, wavelength: 48.5, direction: [0.48, -0.88], phase: 0.85 }
]);

export const OCEAN_GRAVITY = 9.81;
export const OCEAN_STEEPNESS = 0.62;
const TAU = Math.PI * 2;
const WEATHER_SCALE = Object.freeze({ clear: 1, trade: 1.16, squall: 1.8, storm: 2.15 });

export function oceanDepthAt(x, z) {
  return Math.max(0.8, 3 + Math.max(0, (Math.hypot(x, z) - 242) * 0.34));
}

function weatherAmplitude(weather = 'clear') {
  if (typeof weather === 'number') return weather;
  return WEATHER_SCALE[weather] || 1;
}

export function sampleOceanSurface(x, z, time, options = {}) {
  const depth = options.depth ?? oceanDepthAt(x, z);
  const weather = weatherAmplitude(options.weather);
  const shoreCrest = 1 + 0.3 * Math.exp(-depth * 0.12);
  let px = x;
  let py = options.seaLevel ?? 0;
  let pz = z;
  let dPdxX = 1;
  let dPdxY = 0;
  let dPdxZ = 0;
  let dPdzX = 0;
  let dPdzY = 0;
  let dPdzZ = 1;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let jacobian = 1;
  for (const wave of OCEAN_WAVES) {
    const k = TAU / wave.wavelength;
    const amplitude = wave.amplitude * weather * shoreCrest;
    const dx = wave.direction[0];
    const dz = wave.direction[1];
    const omega = Math.sqrt(OCEAN_GRAVITY * k * Math.tanh(k * depth));
    const q = Math.min(0.72, OCEAN_STEEPNESS / Math.max(1, k * amplitude * OCEAN_WAVES.length));
    const phase = k * (dx * x + dz * z) - omega * time + wave.phase;
    const sine = Math.sin(phase);
    const cosine = Math.cos(phase);
    px += q * amplitude * dx * cosine;
    pz += q * amplitude * dz * cosine;
    py += amplitude * sine;
    const akSin = amplitude * k * sine;
    const akCos = amplitude * k * cosine;
    dPdxX -= q * akSin * dx * dx;
    dPdxY += akCos * dx;
    dPdxZ -= q * akSin * dx * dz;
    dPdzX -= q * akSin * dx * dz;
    dPdzY += akCos * dz;
    dPdzZ -= q * akSin * dz * dz;
    const phaseVelocity = amplitude * omega;
    vx += q * phaseVelocity * dx * sine;
    vy -= phaseVelocity * cosine;
    vz += q * phaseVelocity * dz * sine;
    jacobian *= (1 - q * k * amplitude * dx * dx * sine) * (1 - q * k * amplitude * dz * dz * sine);
  }
  // The derivative cross-product matches the normals used in ocean_island.glsl.
  const nx = dPdzY * dPdxZ - dPdzZ * dPdxY;
  const ny = dPdzZ * dPdxX - dPdzX * dPdxZ;
  const nz = dPdzX * dPdxY - dPdzY * dPdxX;
  const normalLength = Math.hypot(nx, ny, nz) || 1;
  return {
    x: px, y: py, z: pz,
    height: py,
    normal: { x: nx / normalLength, y: ny / normalLength, z: nz / normalLength },
    velocity: { x: vx, y: vy, z: vz },
    jacobian,
    depth
  };
}

export function waveUniformData() {
  return OCEAN_WAVES.map((wave) => ({
    base: [wave.amplitude, TAU / wave.wavelength, wave.direction[0], wave.direction[1]],
    phase: wave.phase
  }));
}

export function getWaveHeight(x, z, time, options = {}) {
  return sampleOceanSurface(x, z, time, options).height;
}
