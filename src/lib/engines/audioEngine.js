import { AUDIO_MIX_DEFAULTS, normalizeAudioMix } from './audioMix.js';
import { publishCaption } from '../stores/captions.js';
import { WATERFALL_AUDIO_POSITION } from './waterfallVisuals.js';
export { AUDIO_MIX_DEFAULTS, normalizeAudioMix } from './audioMix.js';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
export const MUSIC_STATES = Object.freeze(['calm', 'wildlife-alert', 'storm', 'night', 'mystery-reveal', 'danger', 'rescue-window']);
export const MUSIC_STATE_PRIORITY = Object.freeze({
  calm: 0, night: 1, 'wildlife-alert': 2, 'mystery-reveal': 3, storm: 4, danger: 5, 'rescue-window': 6
});
export const MUSIC_PROFILES = Object.freeze({
  calm: Object.freeze({ pad: 0.8, melody: 0.4, pulse: 0.02, mystery: 0.02, motif: 'open' }),
  'wildlife-alert': Object.freeze({ pad: 0.7, melody: 0.28, pulse: 0.16, mystery: 0.04, motif: 'watch' }),
  storm: Object.freeze({ pad: 0.68, melody: 0.12, pulse: 0.38, mystery: 0.24, motif: 'storm' }),
  night: Object.freeze({ pad: 0.72, melody: 0.18, pulse: 0.06, mystery: 0.22, motif: 'night' }),
  'mystery-reveal': Object.freeze({ pad: 0.72, melody: 0.5, pulse: 0.04, mystery: 0.64, motif: 'reveal' }),
  danger: Object.freeze({ pad: 0.65, melody: 0.1, pulse: 0.5, mystery: 0.12, motif: 'danger' }),
  'rescue-window': Object.freeze({ pad: 0.86, melody: 0.64, pulse: 0.2, mystery: 0.24, motif: 'home' })
});

export const AUDIO_VARIATIONS = Object.freeze([
  Object.freeze({ pitch: 0.93, brightness: 0.88, noise: 1.04, tail: 0.92 }),
  Object.freeze({ pitch: 1.04, brightness: 1.12, noise: 0.92, tail: 1.07 }),
  Object.freeze({ pitch: 1.09, brightness: 0.96, noise: 1.1, tail: 0.84 }),
  Object.freeze({ pitch: 0.97, brightness: 1.06, noise: 0.86, tail: 1.13 }),
  Object.freeze({ pitch: 0.89, brightness: 0.92, noise: 1.14, tail: 0.98 }),
  Object.freeze({ pitch: 1.02, brightness: 1.16, noise: 0.95, tail: 0.9 }),
  Object.freeze({ pitch: 1.07, brightness: 0.9, noise: 1.02, tail: 1.15 }),
  Object.freeze({ pitch: 0.96, brightness: 1.02, noise: 1.08, tail: 1.03 })
]);

const ACTION_TONES = Object.freeze({
  pickup: Object.freeze({ pitch: 1, impact: 0.9, tail: 0.9 }),
  use: Object.freeze({ pitch: 0.94, impact: 0.84, tail: 0.82 }),
  meeting: Object.freeze({ pitch: 1.12, impact: 0.56, tail: 1.15 }),
  craft: Object.freeze({ pitch: 1.2, impact: 1, tail: 1.05 }),
  build: Object.freeze({ pitch: 0.86, impact: 1.14, tail: 0.82 }),
  fire: Object.freeze({ pitch: 0.78, impact: 1.18, tail: 0.9 }),
  landing: Object.freeze({ pitch: 0.7, impact: 1.34, tail: 0.62 }),
  'raft-board': Object.freeze({ pitch: 0.82, impact: 0.88, tail: 0.74 }),
  'raft-launch': Object.freeze({ pitch: 0.76, impact: 1.2, tail: 1.15 }),
  discovery: Object.freeze({ pitch: 1.42, impact: 0.78, tail: 1.5 }),
  rescue: Object.freeze({ pitch: 1.56, impact: 0.82, tail: 1.65 })
});

const NOTE = Object.freeze({
  D2: 73.416, A2: 110, C3: 130.813, D3: 146.832, F3: 174.614, G3: 195.998, A3: 220,
  C4: 261.626, D4: 293.665, E4: 329.628, F4: 349.228, G4: 391.995, A4: 440, C5: 523.251, D5: 587.33
});
const PHRASE_BPM = 72;
const PHRASE_BARS = 4;
export const MUSIC_PHRASE_SECONDS = 60 / PHRASE_BPM * 4 * PHRASE_BARS;
export const MUSIC_STATE_HYSTERESIS_SECONDS = 1.6;
export const AUDIO_DUCK_PRIORITY = Object.freeze({ action: 1, reveal: 2, rescue: 3 });

export function resolveMusicState(world = {}, transientMood = null) {
  if (world.rescueWindow || world.signalActive || ['signal', 'voyage'].includes(world.ending)) return 'rescue-window';
  if (Number.isFinite(world.health) && world.health <= 20) return 'danger';
  if (world.weather === 'storm' || world.weather === 'squall') return 'storm';
  if (transientMood === 'mystery-reveal') return 'mystery-reveal';
  if (world.wildlifeAlert) return 'wildlife-alert';
  const hour = Number(world.hour);
  if (Number.isFinite(hour) && (hour >= 20 || hour < 5)) return 'night';
  return 'calm';
}

export function nextPhraseBoundary(time, epoch = 0, phraseLength = MUSIC_PHRASE_SECONDS) {
  const now = Math.max(0, Number(time) || 0);
  const start = Number(epoch) || 0;
  const length = Math.max(0.001, Number(phraseLength) || MUSIC_PHRASE_SECONDS);
  return start + (Math.floor((now - start) / length) + 1) * length;
}

export function distance3D(a = {}, b = {}) {
  const dx = (Number(a.x) || 0) - (Number(b.x) || 0);
  const dy = (Number(a.y) || 0) - (Number(b.y) || 0);
  const dz = (Number(a.z) || 0) - (Number(b.z) || 0);
  return Math.hypot(dx, dy, dz);
}

export function createAudioEngine({
  seed = 0x5eed1234,
  musicPhraseSeconds = MUSIC_PHRASE_SECONDS,
  hysteresisSeconds = MUSIC_STATE_HYSTERESIS_SECONDS
} = {}) {
  const phraseSeconds = Math.max(0.04, Number(musicPhraseSeconds) || MUSIC_PHRASE_SECONDS);
  const stateHysteresisSeconds = clamp(Number.isFinite(Number(hysteresisSeconds)) ? Number(hysteresisSeconds) : MUSIC_STATE_HYSTERESIS_SECONDS, 0, 8);
  let context;
  let masterBus;
  let stereoOutput;
  let monoOutput;
  let monoSplitter;
  let monoLeft;
  let monoRight;
  let monoMerger;
  let monoMode = false;
  let musicBus;
  let sfxBus;
  let ambienceBus;
  let musicDuckBus;
  let ambienceDuckBus;
  let musicFilter;
  let sfxFilter;
  let ambienceFilter;
  let worldDelay;
  let worldDelayGain;
  let noiseBuffer;
  let running = false;
  let muted = false;
  let mix = { ...AUDIO_MIX_DEFAULTS };
  let appliedMixLevels = { master: null, music: null, sfx: null, ambience: null };
  let appliedUnderwaterLevel = null;
  let noiseSeed = seed >>> 0;
  let soundSequence = 0;
  let transientMood = null;
  let transientMoodUntil = 0;
  let world = {};
  let underwaterLevel = 0;
  let lastWorldUpdate = -Infinity;
  let duckUntil = 0;
  let duckTimer = null;
  let natureTimer = null;
  let fireTimer = null;
  let musicTimer = null;
  let musicCandidateTimer = null;
  let activeMusicState = 'calm';
  let requestedMusicState = 'calm';
  let pendingMusicState = null;
  let musicStateCandidate = null;
  let musicEpoch = 0;
  let musicNextPhraseAt = 0;
  let musicMinStateUntil = 0;
  let activeDuckPriority = 0;
  let activeMusicDuckLevel = 1;
  let activeAmbienceDuckLevel = 1;
  let lastVariationByType = new Map();
  const nodes = new Set();
  const ambienceLoops = {};
  const musicLayers = {};

  function random() {
    noiseSeed = (noiseSeed + 0x6d2b79f5) >>> 0;
    let value = noiseSeed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function setTarget(parameter, value, time = context?.currentTime || 0, constant = 0.12) {
    if (!parameter) return;
    if (typeof parameter.setTargetAtTime === 'function') parameter.setTargetAtTime(value, time, constant);
    else parameter.value = value;
  }

  function setAt(parameter, value, time = context?.currentTime || 0) {
    if (!parameter) return;
    if (typeof parameter.setValueAtTime === 'function') parameter.setValueAtTime(value, time);
    else parameter.value = value;
  }

  function connectSpatial(source, destination, position) {
    if (!position || !context?.createPanner) {
      source.connect(destination);
      return null;
    }
    const panner = context.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 9;
    panner.maxDistance = 320;
    panner.rolloffFactor = 0.82;
    setPannerPosition(panner, position, 0);
    source.connect(panner).connect(destination);
    return panner;
  }

  function setPannerPosition(panner, position = {}, time = context?.currentTime || 0) {
    if (!panner || !position) return;
    setTarget(panner.positionX, Number(position.x) || 0, time, 0.16);
    setTarget(panner.positionY, Number(position.y) || 0, time, 0.16);
    setTarget(panner.positionZ, Number(position.z) || 0, time, 0.16);
    if (!panner.positionX?.setTargetAtTime) panner.setPosition?.(Number(position.x) || 0, Number(position.y) || 0, Number(position.z) || 0);
  }

  function setListenerPosition(position = {}) {
    const listener = context?.listener;
    if (!listener) return;
    const time = context.currentTime;
    const x = Number(position.x) || 0;
    const y = Number(position.y) || 0;
    const z = Number(position.z) || 0;
    const heading = (Number(position.heading) || 0) * Math.PI / 180;
    const forwardX = Math.sin(heading);
    const forwardZ = -Math.cos(heading);
    setTarget(listener.positionX, x, time, 0.18);
    setTarget(listener.positionY, y, time, 0.18);
    setTarget(listener.positionZ, z, time, 0.18);
    setTarget(listener.forwardX, forwardX, time, 0.18);
    setTarget(listener.forwardY, 0, time, 0.18);
    setTarget(listener.forwardZ, forwardZ, time, 0.18);
    setTarget(listener.upX, 0, time, 0.18);
    setTarget(listener.upY, 1, time, 0.18);
    setTarget(listener.upZ, 0, time, 0.18);
    if (!listener.positionX?.setTargetAtTime) listener.setPosition?.(x, y, z);
    if (!listener.forwardX?.setTargetAtTime) listener.setOrientation?.(forwardX, 0, forwardZ, 0, 1, 0);
  }

  function trackNodes(source, attached = []) {
    const bundle = [source, ...attached].filter(Boolean);
    bundle.forEach((node) => nodes.add(node));
    if (source && 'onended' in source) {
      source.onended = () => {
        for (const node of bundle) {
          nodes.delete(node);
          try { node.disconnect?.(); } catch { /* A finished audio node may already be disconnected. */ }
        }
      };
    }
    return source;
  }

  function makeNoiseBuffer(audio) {
    const seconds = 2;
    const buffer = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * seconds)), audio.sampleRate);
    const channel = buffer.getChannelData(0);
    let brown = 0;
    for (let index = 0; index < channel.length; index += 1) {
      const white = random() * 2 - 1;
      brown = clamp((brown + 0.055 * white) / 1.055, -1, 1);
      channel[index] = clamp(white * 0.62 + brown * 0.38, -1, 1) * 0.34;
    }
    return buffer;
  }

  function ensureContext() {
    if (context) return context;
    const AudioContextClass = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext || globalThis.AudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    noiseBuffer = makeNoiseBuffer(context);
    masterBus = context.createGain();
    masterBus.gain.value = muted ? 0 : mix.master;

    musicBus = context.createGain();
    musicDuckBus = context.createGain();
    musicDuckBus.gain.value = 1;
    musicFilter = context.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 18000;
    musicFilter.Q.value = 0.38;
    musicBus.connect(musicDuckBus).connect(musicFilter).connect(masterBus);
    sfxBus = context.createGain();
    sfxFilter = context.createBiquadFilter();
    sfxFilter.type = 'lowpass';
    sfxFilter.frequency.value = 18000;
    sfxFilter.Q.value = 0.38;
    sfxBus.connect(sfxFilter).connect(masterBus);
    ambienceBus = context.createGain();
    ambienceFilter = context.createBiquadFilter();
    ambienceFilter.type = 'lowpass';
    ambienceFilter.frequency.value = 18000;
    ambienceFilter.Q.value = 0.38;
    ambienceDuckBus = context.createGain();
    ambienceDuckBus.gain.value = 1;
    ambienceBus.connect(ambienceFilter).connect(ambienceDuckBus).connect(masterBus);

    if (context.createDelay) {
      worldDelay = context.createDelay(0.5);
      worldDelay.delayTime.value = 0.09;
      worldDelayGain = context.createGain();
      worldDelayGain.gain.value = 0;
      musicFilter.connect(worldDelay);
      sfxFilter.connect(worldDelay);
      ambienceDuckBus.connect(worldDelay);
      worldDelay.connect(worldDelayGain).connect(masterBus);
    }
    for (const layer of ['pad', 'melody', 'pulse', 'mystery']) {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(musicBus);
      musicLayers[layer] = gain;
    }

    // Keep the normal stereo route intact, with a selectable equal-power mono fold-down.
    stereoOutput = context.createGain();
    monoOutput = context.createGain();
    stereoOutput.gain.value = monoMode ? 0 : 1;
    monoOutput.gain.value = monoMode ? 1 : 0;
    masterBus.connect(stereoOutput).connect(context.destination);
    if (context.createChannelSplitter && context.createChannelMerger) {
      monoSplitter = context.createChannelSplitter(2);
      monoLeft = context.createGain();
      monoRight = context.createGain();
      monoMerger = context.createChannelMerger(1);
      monoLeft.gain.value = 0.5;
      monoRight.gain.value = 0.5;
      masterBus.connect(monoSplitter);
      monoSplitter.connect(monoLeft, 0);
      monoSplitter.connect(monoRight, 1);
      monoLeft.connect(monoMerger, 0, 0);
      monoRight.connect(monoMerger, 0, 0);
      monoMerger.connect(monoOutput);
    } else {
      // GainNode down-mixing is a safe fallback for older Web Audio implementations.
      try {
        monoOutput.channelCount = 1;
        monoOutput.channelCountMode = 'explicit';
        monoOutput.channelInterpretation = 'speakers';
      } catch { /* Some embedded audio backends expose read-only channel settings. */ }
      masterBus.connect(monoOutput);
    }
    monoOutput.connect(context.destination);
    applyMix();
    return context;
  }

  function applyOutputMode() {
    if (!context || !stereoOutput || !monoOutput) return;
    const now = context.currentTime;
    setTarget(stereoOutput.gain, monoMode ? 0 : 1, now, 0.08);
    setTarget(monoOutput.gain, monoMode ? 1 : 0, now, 0.08);
  }

  function applyMix() {
    if (!context || !masterBus) return;
    const now = context.currentTime;
    const levels = { master: muted ? 0 : mix.master, music: mix.music, sfx: mix.sfx, ambience: mix.ambience };
    const routes = {
      master: [masterBus.gain, 0.12],
      music: [musicBus?.gain, 0.12],
      sfx: [sfxBus?.gain, 0.08],
      ambience: [ambienceBus?.gain, 0.18]
    };
    for (const [name, [parameter, smoothing]] of Object.entries(routes)) {
      if (appliedMixLevels[name] === levels[name]) continue;
      setTarget(parameter, levels[name], now, smoothing);
      appliedMixLevels[name] = levels[name];
    }
  }

  function normalizeWorld(input = {}) {
    return {
      ...world,
      ...input,
      position: input.position ? { ...input.position } : world.position,
      fire: input.fire ? { ...input.fire } : world.fire,
      hour: Number.isFinite(Number(input.hour)) ? Number(input.hour) : world.hour,
      weather: input.weather || world.weather || 'clear'
    };
  }

  function setUnderwater(value) {
    underwaterLevel = typeof value === 'number' ? clamp(value, 0, 1) : value ? 1 : 0;
    if (!context || !musicFilter || !sfxFilter || !ambienceFilter) return underwaterLevel;
    if (appliedUnderwaterLevel !== null && Math.abs(appliedUnderwaterLevel - underwaterLevel) < 0.001) return underwaterLevel;
    appliedUnderwaterLevel = underwaterLevel;
    const frequency = lerp(18000, 900, underwaterLevel);
    const delayMix = underwaterLevel * 0.13;
    setTarget(musicFilter?.frequency, frequency, context.currentTime, 0.32);
    setTarget(sfxFilter?.frequency, frequency, context.currentTime, 0.32);
    setTarget(ambienceFilter?.frequency, frequency, context.currentTime, 0.32);
    setTarget(worldDelayGain?.gain, delayMix, context.currentTime, 0.28);
    setTarget(worldDelay?.delayTime, lerp(0.02, 0.105, underwaterLevel), context.currentTime, 0.28);
    return underwaterLevel;
  }

  function loopNoise(name, { bus, filterType = 'lowpass', frequency = 900, gain = 0.05, position = null, q = 0.6, maxDistance = 320 } = {}) {
    if (!context || !noiseBuffer) return null;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noiseBuffer;
    source.loop = true;
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    envelope.gain.value = gain;
    const panner = position ? context.createPanner?.() : null;
    if (panner) {
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 12;
      panner.maxDistance = maxDistance;
      panner.rolloffFactor = 0.78;
      setPannerPosition(panner, position, context.currentTime);
      source.connect(filter).connect(envelope).connect(panner).connect(bus);
    } else {
      source.connect(filter).connect(envelope).connect(bus);
    }
    source.start();
    trackNodes(source, [filter, envelope, panner]);
    ambienceLoops[name] = { source, filter, gain: envelope, panner, baseGain: gain, targetGain: gain, position };
    return ambienceLoops[name];
  }

  function setLoopLevel(name, level, time = context?.currentTime || 0) {
    const loop = ambienceLoops[name];
    const target = clamp(level, 0, 1);
    if (loop && Math.abs(loop.targetGain - target) > 0.002) {
      loop.targetGain = target;
      setTarget(loop.gain.gain, target, time, 2.4);
    }
  }

  function playTone({ start, duration, from, to = from, type = 'sine', level, bus = sfxBus, position = null, attack = 0.01, release = 0.08 }) {
    if (!context || muted || mix.master <= 0 || !bus || !(duration > 0)) return null;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const at = Math.max(context.currentTime + 0.001, Number(start) || context.currentTime + 0.01);
    oscillator.type = type;
    setAt(oscillator.frequency, Math.max(20, from), at);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime?.(Math.max(20, to), at + duration);
    setAt(envelope.gain, 0.0001, at);
    envelope.gain.linearRampToValueAtTime?.(Math.max(0.0002, level), at + Math.min(attack, duration * 0.45));
    setAt(envelope.gain, Math.max(0.0002, level), at + Math.max(attack, duration - release));
    envelope.gain.exponentialRampToValueAtTime?.(0.0001, at + duration);
    oscillator.connect(envelope);
    const panner = connectSpatial(envelope, bus, position);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.02);
    trackNodes(oscillator, [envelope, panner]);
    return oscillator;
  }

  function playNoiseBurst({ start, duration = 0.12, high = 2000, low = 400, level = 0.06, bus = sfxBus, position = null, sequence = soundSequence } = {}) {
    if (!context || muted || mix.master <= 0 || !noiseBuffer || !bus) return null;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const at = Math.max(context.currentTime + 0.001, Number(start) || context.currentTime + 0.01);
    source.buffer = noiseBuffer;
    source.playbackRate.value = 0.86 + (sequence % 7) * 0.041;
    filter.type = 'bandpass';
    filter.Q.value = 0.68 + (sequence % 3) * 0.12;
    setAt(filter.frequency, Math.max(90, high), at);
    filter.frequency.exponentialRampToValueAtTime?.(Math.max(70, low), at + duration);
    setAt(envelope.gain, 0.0001, at);
    envelope.gain.linearRampToValueAtTime?.(Math.max(0.0002, level), at + Math.min(0.008, duration * 0.25));
    envelope.gain.exponentialRampToValueAtTime?.(0.0001, at + duration);
    source.connect(filter).connect(envelope);
    const panner = connectSpatial(envelope, bus, position);
    const offset = (sequence % 9) * 0.11;
    source.start(at, offset, duration);
    trackNodes(source, [filter, envelope, panner]);
    return source;
  }

  function applyMusicProfile(state, at = context?.currentTime || 0) {
    const profile = MUSIC_PROFILES[state] || MUSIC_PROFILES.calm;
    const layerMap = { pad: profile.pad, melody: profile.melody, pulse: profile.pulse, mystery: profile.mystery };
    for (const [name, level] of Object.entries(layerMap)) setTarget(musicLayers[name]?.gain, level, at, 0.42);
  }

  function scheduleMusicPhrase(start, state) {
    if (!context || !running) return;
    const barLength = phraseSeconds / PHRASE_BARS;
    const profile = MUSIC_PROFILES[state] || MUSIC_PROFILES.calm;
    const progression = profile.motif === 'storm' || profile.motif === 'danger'
      ? [NOTE.D3, NOTE.C3, NOTE.A2, NOTE.C3]
      : profile.motif === 'night'
        ? [NOTE.D3, NOTE.A2, NOTE.F3, NOTE.C3]
        : [NOTE.D3, NOTE.F3, NOTE.A2, NOTE.C3];
    const melody = profile.motif === 'storm' || profile.motif === 'danger'
      ? [NOTE.D4, NOTE.C4, NOTE.A3, NOTE.C4, NOTE.D4, NOTE.F4, NOTE.E4, NOTE.C4]
      : profile.motif === 'reveal'
        ? [NOTE.D4, NOTE.A4, NOTE.F4, NOTE.C5, NOTE.A4, NOTE.F4, NOTE.D4, NOTE.E4]
        : [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.G4, NOTE.F4, NOTE.D4, NOTE.C4, NOTE.A3];
    for (let bar = 0; bar < PHRASE_BARS; bar += 1) {
      const barStart = start + bar * barLength;
      const root = progression[bar];
      playTone({ start: barStart, duration: barLength * 0.94, from: root, to: root * 0.995, type: 'sine', level: 0.046, bus: musicLayers.pad, attack: 0.65, release: 0.55 });
      playTone({ start: barStart, duration: barLength * 0.88, from: root * 1.5, to: root * 1.5, type: 'triangle', level: 0.018, bus: musicLayers.pad, attack: 0.9, release: 0.7 });
      if (profile.melody > 0.02) {
        for (let note = 0; note < 2; note += 1) {
          const noteStart = barStart + (note ? 2.45 : 0.85) * (60 / PHRASE_BPM);
          const frequency = melody[(bar * 2 + note) % melody.length];
          playTone({ start: noteStart, duration: 0.68, from: frequency, to: frequency * 0.995, type: 'triangle', level: 0.045, bus: musicLayers.melody, attack: 0.035, release: 0.22 });
        }
      }
      if (profile.pulse > 0.04) {
        playTone({ start: barStart, duration: 0.3, from: NOTE.D2, to: NOTE.A2, type: 'sine', level: 0.065, bus: musicLayers.pulse, attack: 0.012, release: 0.12 });
        if (profile.pulse > 0.28) playTone({ start: barStart + 2 * (60 / PHRASE_BPM), duration: 0.24, from: NOTE.D2 * 1.5, to: NOTE.D2, type: 'triangle', level: 0.038, bus: musicLayers.pulse, attack: 0.01, release: 0.1 });
      }
      if (profile.mystery > 0.05) {
        const high = [NOTE.A4, NOTE.C5, NOTE.D5, NOTE.A4][bar];
        playTone({ start: barStart + 1.65 * (60 / PHRASE_BPM), duration: 1.1, from: high, to: high * 0.997, type: 'sine', level: 0.018, bus: musicLayers.mystery, attack: 0.24, release: 0.55 });
      }
    }
  }

  function startMusic() {
    if (!context || musicTimer || !running) return;
    const start = context.currentTime + 0.12;
    musicEpoch = start;
    musicNextPhraseAt = start + phraseSeconds;
    activeMusicState = resolveMusicState(world, transientMood);
    requestedMusicState = activeMusicState;
    pendingMusicState = null;
    musicStateCandidate = null;
    musicMinStateUntil = start + phraseSeconds;
    applyMusicProfile(activeMusicState, start);
    scheduleMusicPhrase(start, activeMusicState);
    musicTimer = setTimeout(scheduleNextMusicPhrase, Math.max(25, (musicNextPhraseAt - context.currentTime - 0.08) * 1000));
  }

  function scheduleNextMusicPhrase() {
    musicTimer = null;
    if (!context || !running) return;
    const start = Math.max(musicNextPhraseAt, nextPhraseBoundary(context.currentTime + 0.035, musicEpoch, phraseSeconds));
    if (pendingMusicState && start >= musicMinStateUntil) {
      activeMusicState = pendingMusicState;
      pendingMusicState = null;
      musicStateCandidate = null;
      musicMinStateUntil = start + phraseSeconds;
      applyMusicProfile(activeMusicState, start);
    }
    scheduleMusicPhrase(start, activeMusicState);
    musicNextPhraseAt = start + phraseSeconds;
    musicTimer = setTimeout(scheduleNextMusicPhrase, Math.max(25, (musicNextPhraseAt - context.currentTime - 0.08) * 1000));
  }

  function clearMusicCandidate() {
    if (musicCandidateTimer) clearTimeout(musicCandidateTimer);
    musicCandidateTimer = null;
    musicStateCandidate = null;
  }

  function requestMusicState(state) {
    if (!MUSIC_PROFILES[state]) return false;
    requestedMusicState = state;
    if (state === activeMusicState) {
      clearMusicCandidate();
      pendingMusicState = null;
      return true;
    }
    if (!context || !running) {
      pendingMusicState = state;
      return true;
    }
    const critical = state === 'danger' || state === 'rescue-window';
    if (critical) {
      clearMusicCandidate();
      pendingMusicState = state;
      return true;
    }
    if (musicStateCandidate === state) return true;
    clearMusicCandidate();
    pendingMusicState = null;
    musicStateCandidate = state;
    if (stateHysteresisSeconds === 0) {
      pendingMusicState = state;
      return true;
    }
    musicCandidateTimer = setTimeout(() => {
      musicCandidateTimer = null;
      if (running && musicStateCandidate === state && requestedMusicState === state && activeMusicState !== state) pendingMusicState = state;
    }, Math.max(1, stateHysteresisSeconds * 1000));
    return true;
  }

  function beginTransientMood(state, durationSeconds) {
    if (!MUSIC_PROFILES[state] || !context) return;
    transientMood = state;
    transientMoodUntil = context.currentTime + durationSeconds;
    requestMusicState(resolveMusicState(world, transientMood));
    if (transientTimer) clearTimeout(transientTimer);
    transientTimer = setTimeout(() => {
      transientMood = null;
      requestMusicState(resolveMusicState(world));
    }, Math.max(50, durationSeconds * 1000));
  }

  function duckForEvent(durationSeconds = 1.4, strength = 0.55, priority = AUDIO_DUCK_PRIORITY.action) {
    if (!context || muted || mix.master <= 0) return false;
    const now = context.currentTime;
    const duration = clamp(Number(durationSeconds) || 1.4, 0.05, 30);
    const targetMusicLevel = clamp(Number(strength) || 0.55, 0.12, 1);
    const targetAmbienceLevel = clamp(targetMusicLevel - 0.12, 0.12, 1);
    const nextPriority = clamp(Number(priority) || AUDIO_DUCK_PRIORITY.action, 1, 3);
    duckUntil = Math.max(duckUntil, now + duration);
    if (nextPriority >= activeDuckPriority) {
      activeDuckPriority = nextPriority;
      activeMusicDuckLevel = Math.min(activeMusicDuckLevel, targetMusicLevel);
      activeAmbienceDuckLevel = Math.min(activeAmbienceDuckLevel, targetAmbienceLevel);
    }
    setTarget(musicDuckBus?.gain, activeMusicDuckLevel, now, 0.045);
    setTarget(ambienceDuckBus?.gain, activeAmbienceDuckLevel, now, 0.035);
    if (duckTimer) clearTimeout(duckTimer);
    duckTimer = setTimeout(() => {
      if (!context) return;
      setTarget(musicDuckBus?.gain, 1, context.currentTime, 0.32);
      setTarget(ambienceDuckBus?.gain, 1, context.currentTime, 0.46);
      duckUntil = 0;
      activeDuckPriority = 0;
      activeMusicDuckLevel = activeAmbienceDuckLevel = 1;
      duckTimer = null;
    }, Math.max(50, (duckUntil - now) * 1000));
    return true;
  }

  function start() {
    const audio = ensureContext();
    if (!audio || running) return false;
    if (audio.state === 'suspended') audio.resume?.().catch?.(() => {});
    running = true;
    loopNoise('ocean', { bus: ambienceBus, filterType: 'lowpass', frequency: 620, gain: 0.12, q: 0.42 });
    loopNoise('wind', { bus: ambienceBus, filterType: 'lowpass', frequency: 1450, gain: 0.045, q: 0.55 });
    loopNoise('waterfall', { bus: ambienceBus, filterType: 'bandpass', frequency: 420, gain: 0.08, position: WATERFALL_AUDIO_POSITION, q: 0.34, maxDistance: 310 });
    applyWorldAmbience();
    startMusic();
    scheduleNatureEvent();
    scheduleFireCrackle();
    return true;
  }

  function startAmbient() { return start(); }

  function applyWorldAmbience() {
    if (!context || !running) return;
    const weatherScale = world.weather === 'storm' ? 1.48 : world.weather === 'squall' ? 1.23 : world.weather === 'trade' ? 1.05 : 0.86;
    const oceanScale = world.weather === 'storm' ? 1.35 : world.weather === 'squall' ? 1.14 : 1;
    const night = Number.isFinite(world.hour) && (world.hour >= 19 || world.hour < 5);
    setLoopLevel('ocean', 0.105 * oceanScale);
    setLoopLevel('wind', 0.033 * weatherScale * (night ? 0.88 : 1));
    if (world.position) setListenerPosition(world.position);
    const waterfall = ambienceLoops.waterfall;
    if (waterfall?.panner) setPannerPosition(waterfall.panner, WATERFALL_AUDIO_POSITION);
    else if (waterfall && world.position) {
      const distance = distance3D(world.position, WATERFALL_AUDIO_POSITION);
      setLoopLevel('waterfall', 0.11 * clamp(1 - distance / 300, 0, 1));
    }
    const underwater = world.diving ? 1 : world.swimming ? 0.46 : 0;
    setUnderwater(underwater);
  }

  function updateWorldState(nextWorld = {}) {
    const previousWorld = world;
    world = normalizeWorld(nextWorld);
    if (running) {
      if (previousWorld.weather && previousWorld.weather !== world.weather) {
        if (world.weather === 'storm' || world.weather === 'squall') {
          publishCaption({ text: 'Storm winds rise and the surf grows louder.', speaker: 'Environment', kind: 'sound', duration: 5200 });
        } else if (previousWorld.weather === 'storm' || previousWorld.weather === 'squall') {
          publishCaption({ text: 'The storm passes; wind and surf begin to ease.', speaker: 'Environment', kind: 'sound', duration: 5200 });
        }
      }
      if (typeof previousWorld.wildlifeAlert === 'boolean' && previousWorld.wildlifeAlert !== Boolean(world.wildlifeAlert) && world.wildlifeAlert) {
        publishCaption({ text: 'Wildlife moves nearby.', speaker: 'Environment', kind: 'sound', duration: 4200 });
      }
      if (typeof previousWorld.fire?.lit === 'boolean' && previousWorld.fire.lit !== Boolean(world.fire?.lit)) {
        publishCaption({
          text: world.fire?.lit ? 'A fire crackles nearby.' : 'The fire has gone out.',
          speaker: 'Environment', kind: 'sound', duration: 4600
        });
      }
      if (typeof previousWorld.diving === 'boolean' && previousWorld.diving !== Boolean(world.diving)) {
        publishCaption({
          text: world.diving ? 'The water muffles the sounds above.' : 'Surface again; island sounds return.',
          speaker: 'Environment', kind: 'sound', duration: 4200
        });
      }
    }
    if (!context) return resolveMusicState(world, transientMood);
    const now = context.currentTime;
    const desired = resolveMusicState(world, transientMood && now < transientMoodUntil ? transientMood : null);
    requestMusicState(desired);
    if (now - lastWorldUpdate >= 0.18) {
      lastWorldUpdate = now;
      applyWorldAmbience();
    }
    return desired;
  }

  function nextNatureEvent() {
    if (!running || !context) return;
    const delay = 8000 + random() * 12000;
    natureTimer = setTimeout(() => {
      natureTimer = null;
      if (!running || !context) return;
      const hour = Number.isFinite(world.hour) ? world.hour : 12;
      const weather = world.weather || 'clear';
      const player = world.position || { x: 0, y: 0, z: 0 };
      if (weather === 'storm' || weather === 'squall') {
        const mastDistance = distance3D(player, { x: 32, y: 44, z: -35 });
        if (mastDistance < 155 && random() < 0.62) {
          playNoiseBurst({ start: context.currentTime + 0.01, duration: 0.18, high: 950, low: 210, level: 0.038, bus: ambienceBus, position: { x: 32, y: 44, z: -35 }, sequence: Math.floor(random() * 90) });
          publishCaption({ text: 'A hard gust rattles the wreckage.', speaker: 'Environment', kind: 'sound', duration: 4000 });
        }
      } else if (hour >= 5.5 && hour < 18) {
        const offset = { x: player.x + (random() - 0.5) * 36, y: player.y + 5 + random() * 9, z: player.z + (random() - 0.5) * 36 };
        const start = context.currentTime + 0.01;
        const chirps = 2 + Math.floor(random() * 3);
        for (let index = 0; index < chirps; index += 1) {
          const pitch = 1350 + random() * 950;
          playTone({ start: start + index * (0.075 + random() * 0.045), duration: 0.075 + random() * 0.07, from: pitch, to: pitch * (0.88 + random() * 0.17), type: 'sine', level: 0.018 + random() * 0.012, bus: ambienceBus, position: offset, attack: 0.006, release: 0.035 });
        }
        publishCaption({ text: 'Birds call from the trees.', speaker: 'Environment', kind: 'sound', duration: 3600 });
      } else {
        const offset = { x: player.x + (random() - 0.5) * 22, y: player.y + 2, z: player.z + (random() - 0.5) * 22 };
        const pitch = 1900 + random() * 650;
        playTone({ start: context.currentTime + 0.01, duration: 0.11, from: pitch, to: pitch * 0.98, type: 'sine', level: 0.009 + random() * 0.008, bus: ambienceBus, position: offset, attack: 0.025, release: 0.05 });
        publishCaption({ text: 'Night insects call nearby.', speaker: 'Environment', kind: 'sound', duration: 3600 });
      }
      nextNatureEvent();
    }, delay);
  }

  function scheduleNatureEvent() { if (running && !natureTimer) nextNatureEvent(); }

  function scheduleFireCrackle() {
    if (!running || fireTimer) return;
    fireTimer = setTimeout(() => {
      fireTimer = null;
      if (!running || !context) return;
      if (world.fire?.lit) {
        const position = Number.isFinite(world.fire.x) && Number.isFinite(world.fire.z)
          ? { x: world.fire.x, y: world.fire.y || 0, z: world.fire.z }
          : world.position;
        const intensity = clamp((world.fire.temperature || 250) / 650, 0.25, 1);
        playNoiseBurst({ start: context.currentTime + 0.005, duration: 0.035 + random() * 0.035, high: 3600 + random() * 2400, low: 800 + random() * 600, level: 0.023 * intensity, bus: ambienceBus, position, sequence: Math.floor(random() * 100) });
      }
      scheduleFireCrackle();
    }, world.fire?.lit ? 260 + random() * 540 : 850);
  }

  function variationFor(type) {
    const index = soundSequence++;
    const previous = lastVariationByType.get(type);
    let variationIndex = Math.floor(random() * AUDIO_VARIATIONS.length);
    if (variationIndex === previous) variationIndex = (variationIndex + 1 + Math.floor(random() * (AUDIO_VARIATIONS.length - 1))) % AUDIO_VARIATIONS.length;
    lastVariationByType.set(type, variationIndex);
    return { variation: AUDIO_VARIATIONS[variationIndex], sequence: index };
  }

  function playActionSound(feedback = {}) {
    if (muted || mix.master <= 0) return false;
    const audio = ensureContext();
    if (!audio) return false;
    if (audio.state === 'suspended') audio.resume?.().catch?.(() => {});
    const strengthValue = Number(feedback.intensity);
    const strength = clamp(Number.isFinite(strengthValue) ? strengthValue : 1, 0, 2);
    if (strength <= 0) return false;
    const type = feedback.type || 'pickup';
    if (type === 'discovery') duckForEvent(1.9, 0.38, AUDIO_DUCK_PRIORITY.reveal);
    else if (type === 'rescue') duckForEvent(2.8, 0.3, AUDIO_DUCK_PRIORITY.rescue);
    else if (type === 'meeting' || type === 'raft-launch') duckForEvent(1.6, 0.48, AUDIO_DUCK_PRIORITY.action);
    if (type === 'discovery') beginTransientMood('mystery-reveal', 16);
    if (type === 'rescue') beginTransientMood('rescue-window', 24);
    // SFX can be independently silenced without suppressing the adaptive reveal/rescue score.
    if (mix.sfx <= 0) return false;
    const { variation, sequence } = variationFor(type);
    const profile = ACTION_TONES[type] || ACTION_TONES[feedback.tier] || ACTION_TONES.pickup;
    const pitch = profile.pitch * variation.pitch;
    const levelScale = clamp(0.68 + strength * 0.32, 0.5, 1.25);
    const start = audio.currentTime + 0.006;
    const position = feedback.position || world.position;
    // A pre-hit whoosh, transient impact, and tonal tail form one short, varied action cue.
    playTone({ start, duration: 0.055, from: 175 * pitch, to: 255 * pitch, type: 'sine', level: 0.035 * levelScale, bus: sfxBus, position });
    playNoiseBurst({ start: start + 0.018, duration: 0.13, high: 1900 * pitch * variation.brightness, low: 330 * pitch, level: 0.095 * levelScale * variation.noise, bus: sfxBus, position, sequence });
    playTone({ start: start + 0.075, duration: 0.11, from: 126 * pitch, to: 68 * pitch, type: 'sine', level: 0.16 * profile.impact * levelScale, bus: sfxBus, position, attack: 0.004, release: 0.06 });
    playNoiseBurst({ start: start + 0.076, duration: 0.032, high: 2800 * pitch * variation.brightness, low: 820 * pitch, level: 0.07 * profile.impact * levelScale * variation.noise, bus: sfxBus, position, sequence: sequence + 3 });
    playTone({ start: start + 0.12, duration: 0.24 * variation.tail, from: 480 * pitch, to: 335 * pitch, type: 'triangle', level: 0.065 * profile.tail * levelScale, bus: sfxBus, position, attack: 0.018, release: 0.09 });
    return true;
  }

  function crackle() {
    if (muted || mix.master <= 0 || mix.ambience <= 0) return false;
    const audio = ensureContext();
    if (!audio) return false;
    const position = Number.isFinite(world.fire?.x) && Number.isFinite(world.fire?.z)
      ? { x: world.fire.x, y: world.fire.y || 0, z: world.fire.z }
      : world.position;
    const pitch = 850 + random() * 1500;
    return Boolean(playTone({ start: audio.currentTime + 0.005, duration: 0.055, from: pitch, to: pitch * 0.7, type: 'triangle', level: 0.024, bus: ambienceBus, position, attack: 0.002, release: 0.025 }));
  }

  function setMix(values = {}) {
    mix = normalizeAudioMix({ ...mix, ...values });
    applyMix();
    return { ...mix };
  }

  function setMono(value) {
    monoMode = Boolean(value);
    applyOutputMode();
    return monoMode;
  }

  function stop() {
    running = false;
    clearTimeout(natureTimer);
    clearTimeout(fireTimer);
    clearTimeout(musicTimer);
    clearTimeout(musicCandidateTimer);
    clearTimeout(duckTimer);
    clearTimeout(transientTimer);
    natureTimer = fireTimer = musicTimer = musicCandidateTimer = duckTimer = transientTimer = null;
    for (const node of [...nodes]) {
      try { node.stop?.(); } catch { /* Some sources already ended. */ }
      try { node.disconnect?.(); } catch { /* Detached nodes can be disconnected more than once. */ }
    }
    nodes.clear();
    Object.keys(ambienceLoops).forEach((key) => delete ambienceLoops[key]);
    Object.keys(musicLayers).forEach((key) => delete musicLayers[key]);
    context?.close?.();
    context = masterBus = stereoOutput = monoOutput = monoSplitter = monoLeft = monoRight = monoMerger = null;
    musicBus = sfxBus = ambienceBus = musicDuckBus = ambienceDuckBus = musicFilter = sfxFilter = ambienceFilter = worldDelay = worldDelayGain = noiseBuffer = null;
    activeMusicState = requestedMusicState = 'calm';
    pendingMusicState = musicStateCandidate = transientMood = null;
    transientMoodUntil = duckUntil = 0;
    appliedMixLevels = { master: null, music: null, sfx: null, ambience: null };
    appliedUnderwaterLevel = null;
    underwaterLevel = 0;
    activeDuckPriority = 0;
    activeMusicDuckLevel = activeAmbienceDuckLevel = 1;
    musicEpoch = musicNextPhraseAt = musicMinStateUntil = 0;
    lastWorldUpdate = -Infinity;
    return true;
  }

  let transientTimer = null;
  return {
    start,
    startAmbient,
    crackle,
    playActionSound,
    setMix,
    setVolumes: setMix,
    setMono,
    setMuted(value) { muted = Boolean(value); applyMix(); return muted; },
    setVolume(value) { mix = normalizeAudioMix({ ...mix, master: value }); applyMix(); return mix.master; },
    setUnderwater,
    updateWorldState,
    setMusicState(state) { return requestMusicState(state); },
    duckForEvent,
    stop,
    get active() { return running; },
    get muted() { return muted; },
    getDiagnostics() {
      return {
        active: running,
        muted,
        mono: monoMode,
        mix: { ...mix },
        buses: ['master', 'music', 'sfx', 'ambience'],
        busLevels: {
          master: muted ? 0 : mix.master,
          music: mix.music,
          sfx: mix.sfx,
          ambience: mix.ambience
        },
        effectiveLevels: {
          music: (muted ? 0 : mix.master) * mix.music,
          sfx: (muted ? 0 : mix.master) * mix.sfx,
          ambience: (muted ? 0 : mix.master) * mix.ambience
        },
        musicState: activeMusicState,
        requestedMusicState,
        pendingMusicState,
        musicStateCandidate,
        underwaterLevel,
        ducking: Boolean(context && context.currentTime < duckUntil),
        duckingPriority: activeDuckPriority,
        duckLevels: { music: activeMusicDuckLevel, ambience: activeAmbienceDuckLevel },
        ambienceBeds: Object.keys(ambienceLoops)
      };
    }
  };
}
