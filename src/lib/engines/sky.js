import { solarPosition } from './timeOfDay.js';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';

// Tunable look-dev targets for the six day/night and weather lighting states (U16).
export const LIGHTING_STATES = Object.freeze({
  dawn: Object.freeze({
    ambient: 0.72, sunIntensity: 1.42, fogColor: PALETTE.ridgeMist, skyTop: PALETTE.skyTeal, skyMiddle: PALETTE.ridgeMist, skyHorizon: PALETTE.skyGold,
    fogDensity: 0.0017, sunColor: PALETTE.skyGold, warmth: 0.72, coolness: 0.04, saturation: 1.05, bloomStrength: 0.2
  }),
  day: Object.freeze({
    ambient: 1.22, sunIntensity: 2.68, fogColor: PALETTE.ridgeMist, skyTop: PALETTE.skyTeal, skyMiddle: PALETTE.ridgeMist, skyHorizon: PALETTE.ridgeMist,
    fogDensity: 0.00135, sunColor: '#fff2d5', warmth: 0.06, coolness: 0.02, saturation: 1.02, bloomStrength: 0.18
  }),
  dusk: Object.freeze({
    ambient: 0.62, sunIntensity: 1.22, fogColor: '#b9847d', skyTop: '#354561', skyMiddle: '#6f7786', skyHorizon: '#ed9074',
    fogDensity: 0.0019, sunColor: '#ffad7b', warmth: 0.82, coolness: 0.1, saturation: 1.01, bloomStrength: 0.18
  }),
  night: Object.freeze({
    ambient: 0.12, sunIntensity: 0.18, fogColor: '#14282e', skyTop: '#111c31', skyMiddle: '#1d2c39', skyHorizon: '#243441',
    fogDensity: 0.00185, sunColor: '#9db7d2', warmth: 0, coolness: 0.34, saturation: 0.86, bloomStrength: 0.12
  }),
  squall: Object.freeze({
    ambient: 0.62, sunIntensity: 0.85, ambientScale: 0.68, ambientLift: 0.025, keyScale: 0.42, fogColor: '#738388', skyTop: '#405865', skyMiddle: '#60777a', skyHorizon: '#859291',
    fogDensity: 0.00255, sunColor: '#b9cbd0', warmth: 0, coolness: 0.25, saturation: 0.82, bloomStrength: 0.2
  }),
  storm: Object.freeze({
    ambient: 0.42, sunIntensity: 0.48, ambientScale: 0.52, ambientLift: 0.025, keyScale: 0.2, fogColor: '#586a72', skyTop: '#273945', skyMiddle: '#3d515a', skyHorizon: '#60747a',
    fogDensity: 0.0032, sunColor: '#a9c2d3', warmth: 0, coolness: 0.38, saturation: 0.72, bloomStrength: 0.24
  })
});

const TIME_KEYS = Object.freeze([
  { hour: 0, state: 'night' },
  { hour: 4.8, state: 'night' },
  { hour: 6.2, state: 'dawn' },
  { hour: 8.1, state: 'day' },
  { hour: 15.9, state: 'day' },
  { hour: 17.8, state: 'dusk' },
  { hour: 19.2, state: 'night' },
  { hour: 24, state: 'night' }
]);

const smoothstep = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const lerp = (a, b, t) => a + (b - a) * t;

export const WEATHER_TRANSITION_SECONDS = 18;

function hexChannels(color) {
  const hex = String(color).replace('#', '');
  return [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

function mixHex(first, second, amount) {
  const t = clamp(amount, 0, 1);
  const a = hexChannels(first);
  const b = hexChannels(second);
  return `#${a.map((channel, index) => Math.round(lerp(channel, b[index], t)).toString(16).padStart(2, '0')).join('')}`;
}

function timeStateAt(hour) {
  const normalized = ((Number(hour) % 24) + 24) % 24;
  for (let index = 0; index < TIME_KEYS.length - 1; index += 1) {
    const from = TIME_KEYS[index];
    const to = TIME_KEYS[index + 1];
    if (normalized > to.hour) continue;
    const linear = to.hour === from.hour ? 1 : (normalized - from.hour) / (to.hour - from.hour);
    const mix = smoothstep(linear);
    const start = LIGHTING_STATES[from.state];
    const end = LIGHTING_STATES[to.state];
    const blended = {};
    for (const key of ['ambient', 'sunIntensity', 'fogDensity', 'warmth', 'coolness', 'saturation', 'bloomStrength']) {
      blended[key] = lerp(start[key], end[key], mix);
    }
    for (const key of ['fogColor', 'skyTop', 'skyMiddle', 'skyHorizon', 'sunColor']) {
      blended[key] = mixHex(start[key], end[key], mix);
    }
    blended.phase = mix < 0.5 ? from.state : to.state;
    return blended;
  }
  return { ...LIGHTING_STATES.night, phase: 'night' };
}

const WEATHER_LIGHTING = Object.freeze({
  clear: Object.freeze({ amount: 0, ambientScale: 1, ambientLift: 0, keyScale: 1, fogColor: '#a8c9c9', skyTop: '#397c8d', skyMiddle: '#83b4b7', skyHorizon: '#9cc5c5', fogDensity: 0.00135, sunColor: '#fff2d5', warmth: 0.06, coolness: 0.02, saturation: 1.02, bloomStrength: 0.18 }),
  trade: Object.freeze({ amount: 0.18, ambientScale: 0.94, ambientLift: 0.012, keyScale: 0.82, fogColor: '#a9c0bd', skyTop: '#4c8088', skyMiddle: '#88aeb0', skyHorizon: '#a9c2bd', fogDensity: 0.00165, sunColor: '#e0dfcf', warmth: 0.02, coolness: 0.06, saturation: 0.96, bloomStrength: 0.18 }),
  squall: Object.freeze({ amount: 0.76, ...LIGHTING_STATES.squall }),
  storm: Object.freeze({ amount: 0.94, ...LIGHTING_STATES.storm })
});

export function skyLighting(hour, day = 1, latitude = -12, weather = 'clear', lightning = 0) {
  const sun = solarPosition(hour, Math.max(1, day), latitude);
  const daylight = Math.max(0, Math.min(1, (sun.elevationDegrees + 8) / 50));
  const dawn = Math.max(0, 1 - Math.abs(hour - 6.2) / 2.7);
  const dusk = Math.max(0, 1 - Math.abs(hour - 17.8) / 2.7);
  const twilight = Math.max(dawn, dusk);
  const time = timeStateAt(hour);
  const weatherType = Object.hasOwn(WEATHER_LIGHTING, weather) ? weather : 'clear';
  const weatherTarget = WEATHER_LIGHTING[weatherType];
  const weatherMix = weatherTarget.amount;
  const flash = weatherType === 'storm' ? clamp(Number(lightning) || 0, 0, 1) : 0;
  const weatherAmbient = time.ambient * weatherTarget.ambientScale + weatherTarget.ambientLift;

  return {
    sun,
    daylight,
    twilight,
    phase: time.phase,
    weather: weatherType,
    lightning: flash,
    ambient: lerp(time.ambient, weatherAmbient, weatherMix) + flash * 1.9,
    sunIntensity: time.sunIntensity * lerp(1, weatherTarget.keyScale, weatherMix) + flash * 3.6,
    fogColor: mixHex(mixHex(time.fogColor, weatherTarget.fogColor, weatherMix), '#bdd1d9', flash * 0.72),
    skyTop: mixHex(mixHex(time.skyTop, weatherTarget.skyTop, weatherMix), '#b8cfda', flash * 0.32),
    skyMiddle: mixHex(mixHex(time.skyMiddle, weatherTarget.skyMiddle, weatherMix), '#c4d7dd', flash * 0.38),
    skyHorizon: mixHex(mixHex(time.skyHorizon, weatherTarget.skyHorizon, weatherMix), '#d2dde0', flash * 0.42),
    fogDensity: lerp(time.fogDensity, weatherTarget.fogDensity, weatherMix) * (1 - flash * 0.2),
    sunColor: mixHex(time.sunColor, weatherTarget.sunColor, weatherMix),
    warmth: lerp(time.warmth, weatherTarget.warmth, weatherMix),
    coolness: lerp(time.coolness, weatherTarget.coolness, weatherMix),
    saturation: lerp(time.saturation, weatherTarget.saturation, weatherMix),
    bloomStrength: lerp(time.bloomStrength, weatherTarget.bloomStrength, weatherMix) + flash * 0.1,
    outlineStrength: 0.18
  };
}

export function blendSkyLighting(from, to, amount) {
  if (!from) return to;
  if (!to) return from;
  const mix = smoothstep(amount);
  const blended = { ...to };
  for (const key of ['daylight', 'twilight', 'lightning', 'ambient', 'sunIntensity', 'fogDensity', 'warmth', 'coolness', 'saturation', 'bloomStrength', 'outlineStrength']) {
    if (Number.isFinite(from[key]) && Number.isFinite(to[key])) blended[key] = lerp(from[key], to[key], mix);
  }
  for (const key of ['fogColor', 'skyTop', 'skyMiddle', 'skyHorizon', 'sunColor']) {
    if (typeof from[key] === 'string' && typeof to[key] === 'string') blended[key] = mixHex(from[key], to[key], mix);
  }
  blended.phase = to.phase;
  blended.weather = to.weather;
  blended.sun = to.sun || from.sun;
  return blended;
}

export function createLightningController({ seed = 41, initialDelay = 8, minInterval = 18, maxInterval = 34 } = {}) {
  let randomState = seed >>> 0;
  let untilNext = Math.max(0, Number(initialDelay) || 0);
  let age = -1;
  let peak = 0;
  const minDelay = Math.max(0.1, Number(minInterval) || 18);
  const maxDelay = Math.max(minDelay, Number(maxInterval) || minDelay);
  const random = () => {
    randomState += 0x6d2b79f5;
    let value = randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  return {
    advance(dt, weather = 'clear') {
      const step = Math.max(0, Number(dt) || 0);
      if (weather !== 'storm') {
        untilNext = Math.max(0.5, Number(initialDelay) || 0.5);
        age = -1;
        peak = 0;
        return 0;
      }
      if (age >= 0) {
        age += step;
        if (age > 0.56) age = -1;
      }
      if (age < 0) {
        untilNext -= step;
        if (untilNext <= 0) {
          age = 0;
          peak = 0.72 + random() * 0.28;
          untilNext = minDelay + random() * (maxDelay - minDelay);
        }
      }
      if (age < 0) return 0;
      const attack = smoothstep(age / 0.07);
      const fade = clamp(1 - Math.max(0, age - 0.07) / 0.49, 0, 1);
      const intensity = peak * attack * fade * fade;
      return intensity < 1e-8 ? 0 : intensity;
    },
    reset() {
      randomState = seed >>> 0;
      untilNext = Math.max(0, Number(initialDelay) || 0);
      age = -1;
      peak = 0;
    }
  };
}
