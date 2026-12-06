import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { captionState, clearCaptions } from '../stores/captions.js';
import { settings } from '../stores/settings.js';
import {
  AUDIO_DUCK_PRIORITY,
  AUDIO_MIX_DEFAULTS,
  AUDIO_VARIATIONS,
  MUSIC_PHRASE_SECONDS,
  createAudioEngine,
  distance3D,
  nextPhraseBoundary,
  normalizeAudioMix,
  resolveMusicState
} from './audioEngine.js';
import { WATERFALL_AUDIO_POSITION } from './waterfallVisuals.js';

class FakeParam {
  value = 0;
  events = [];
  setValueAtTime(value, time) { this.value = value; this.events.push({ method: 'set', value, time }); }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push({ method: 'linear', value, time }); }
  exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push({ method: 'exponential', value, time }); }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push({ method: 'target', value, time, constant }); }
}

class FakeNode {
  constructor() {
    this.gain = new FakeParam();
    this.frequency = new FakeParam();
    this.playbackRate = new FakeParam();
    this.Q = new FakeParam();
    this.delayTime = new FakeParam();
    this.events = [];
  }
  connect(node) { this.events.push(['connect', node]); return node; }
  disconnect() {}
  start(...args) { this.events.push(['start', ...args]); }
  stop(...args) { this.events.push(['stop', ...args]); }
}

class FakeAudioContext {
  static instances = [];
  startedAt = Date.now();
  get currentTime() { return 1 + (Date.now() - this.startedAt) / 1000; }
  sampleRate = 32;
  state = 'running';
  destination = new FakeNode();
  listener = {
    positionX: new FakeParam(), positionY: new FakeParam(), positionZ: new FakeParam(),
    forwardX: new FakeParam(), forwardY: new FakeParam(), forwardZ: new FakeParam(),
    upX: new FakeParam(), upY: new FakeParam(), upZ: new FakeParam()
  };
  oscillators = [];
  sources = [];
  filters = [];
  gains = [];
  splitters = [];
  mergers = [];

  constructor() { FakeAudioContext.instances.push(this); }
  createGain() { const node = new FakeNode(); this.gains.push(node); return node; }
  createBiquadFilter() { const node = new FakeNode(); this.filters.push(node); return node; }
  createOscillator() { const node = new FakeNode(); this.oscillators.push(node); return node; }
  createBufferSource() { const node = new FakeNode(); this.sources.push(node); return node; }
  createChannelSplitter() { const node = new FakeNode(); this.splitters.push(node); return node; }
  createChannelMerger() { const node = new FakeNode(); this.mergers.push(node); return node; }
  createBuffer(_channels, length) { return { getChannelData: () => new Float32Array(length) }; }
  close() { return Promise.resolve(); }
}

function installFakeAudioContext() {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { AudioContext: FakeAudioContext }
  });
  FakeAudioContext.instances.length = 0;
  return () => {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
  };
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test('mix normalization clamps category levels and keeps legacy master-volume names', () => {
  assert.deepEqual(normalizeAudioMix({ volume: 0.8, musicVolume: 1.4, sfx: -0.2, ambience: 0.25 }), {
    master: 0.8,
    music: 1,
    sfx: 0,
    ambience: 0.25
  });
  assert.deepEqual(normalizeAudioMix({}), AUDIO_MIX_DEFAULTS);
});

test('master, music, SFX and ambience buses receive smooth independent gain changes', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine();
    audio.setMix({ master: 0.72, music: 0.31, sfx: 0.58, ambience: 0.84 });
    assert.equal(audio.startAmbient(), true);
    const context = FakeAudioContext.instances.at(-1);
    audio.setMix({ master: 0.65, music: 0.24, sfx: 0.41, ambience: 0.7 });
    const mix = audio.getDiagnostics();

    assert.deepEqual(mix.buses, ['master', 'music', 'sfx', 'ambience']);
    assert.deepEqual(mix.busLevels, { master: 0.65, music: 0.24, sfx: 0.41, ambience: 0.7 });
    assert.ok(Math.abs(mix.effectiveLevels.music - 0.156) < 1e-12);
    assert.ok(Math.abs(mix.effectiveLevels.sfx - 0.2665) < 1e-12);
    assert.ok(Math.abs(mix.effectiveLevels.ambience - 0.455) < 1e-12);
    assert.equal(context.gains[0].gain.events.at(-1).constant, 0.12, 'master gain changes are smoothed');
    assert.equal(context.gains[1].gain.events.at(-1).value, 0.24, 'music level has its own bus gain');
    assert.equal(context.gains[3].gain.events.at(-1).value, 0.41, 'SFX level has its own bus gain');
    assert.equal(context.gains[4].gain.events.at(-1).value, 0.7, 'ambience level has its own bus gain');

    audio.setMuted(true);
    assert.equal(audio.getDiagnostics().busLevels.master, 0);
    assert.equal(audio.getDiagnostics().busLevels.music, 0.24, 'mute is a master gate; saved category levels remain intact');
    audio.stop();
  } finally {
    restore();
  }
});

test('mono mode folds both output channels into one centre mix and can return to stereo', () => {
  const restore = installFakeAudioContext();
  const audio = createAudioEngine();
  try {
    assert.equal(audio.setMono(true), true);
    audio.startAmbient();
    const context = FakeAudioContext.instances.at(-1);
    const [stereoOutput, monoOutput, leftMix, rightMix] = context.gains.slice(10, 14);
    assert.equal(audio.getDiagnostics().mono, true);
    assert.equal(stereoOutput.gain.value, 0, 'the stereo route is disabled while mono is active');
    assert.equal(monoOutput.gain.value, 1, 'the summed mono route is sent to the destination');
    assert.equal(leftMix.gain.value, 0.5);
    assert.equal(rightMix.gain.value, 0.5);
    assert.equal(context.splitters.length, 1);
    assert.equal(context.mergers.length, 1);

    audio.setMono(false);
    assert.equal(audio.getDiagnostics().mono, false);
    assert.equal(stereoOutput.gain.value, 1);
    assert.equal(monoOutput.gain.value, 0);
  } finally {
    audio.stop();
    restore();
  }
});

test('action cues keep three distinct layers and round-robin variation prevents identical repeats', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine({ seed: 417 });
    const pitchSequence = [];
    for (let repeat = 0; repeat < 9; repeat += 1) {
      assert.equal(audio.playActionSound({ type: 'pickup', intensity: 1 }), true);
      const context = FakeAudioContext.instances.at(-1);
      const actionStart = context.oscillators.length - 3;
      if (repeat === 0) assert.equal(context.sources.length, 2, 'whoosh and impact transient are separate layers');
      pitchSequence.push(context.oscillators[actionStart].frequency.events[0].value);
    }
    assert.equal(new Set(pitchSequence).size > 1, true);
    for (let index = 1; index < pitchSequence.length; index += 1) {
      assert.notEqual(pitchSequence[index], pitchSequence[index - 1], 'adjacent repeats rotate to a different pitch/texture profile');
    }
    assert.equal(AUDIO_VARIATIONS.length, 8);
    audio.stop();
  } finally {
    restore();
  }
});

test('muted or zero-SFX action cues schedule no sound layers', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine();
    assert.equal(audio.playActionSound({ type: 'pickup' }), true);
    const context = FakeAudioContext.instances.at(-1);
    const initialOscillatorCount = context.oscillators.length;

    audio.setMix({ sfx: 0 });
    assert.equal(audio.playActionSound({ type: 'craft' }), false);
    audio.setMix({ sfx: 0.7 });
    audio.setMuted(true);
    assert.equal(audio.playActionSound({ type: 'discovery' }), false);
    assert.equal(context.oscillators.length, initialOscillatorCount, 'muting never creates extra audio nodes');
    audio.stop();
  } finally {
    restore();
  }
});

test('discovery still ducks ambience and cues reveal music when the SFX bus is set to zero', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine({ musicPhraseSeconds: 0.12, hysteresisSeconds: 0 });
    audio.startAmbient();
    const context = FakeAudioContext.instances.at(-1);
    audio.setMix({ sfx: 0 });
    const oscillatorCount = context.oscillators.length;
    assert.equal(audio.playActionSound({ type: 'discovery' }), false, 'zero SFX schedules no action layers');
    assert.equal(context.oscillators.length, oscillatorCount);
    assert.equal(audio.getDiagnostics().requestedMusicState, 'mystery-reveal');
    assert.equal(audio.getDiagnostics().duckingPriority, AUDIO_DUCK_PRIORITY.reveal);
    audio.stop();
  } finally {
    restore();
  }
});

test('music state resolver covers calm, wildlife alert, weather, night, danger, reveal and rescue priorities', () => {
  assert.equal(resolveMusicState({ hour: 10, weather: 'clear', health: 100 }), 'calm');
  assert.equal(resolveMusicState({ hour: 10, wildlifeAlert: true }), 'wildlife-alert');
  assert.equal(resolveMusicState({ hour: 10, weather: 'squall' }), 'storm');
  assert.equal(resolveMusicState({ hour: 22 }), 'night');
  assert.equal(resolveMusicState({ hour: 12, health: 15 }), 'danger');
  assert.equal(resolveMusicState({ hour: 12 }, 'mystery-reveal'), 'mystery-reveal');
  assert.equal(resolveMusicState({ hour: 12, rescueWindow: true, health: 1, weather: 'storm' }), 'rescue-window');
  assert.equal(resolveMusicState({ hour: 12, weather: 'storm' }, 'mystery-reveal'), 'storm');
  assert.equal(nextPhraseBoundary(0, 0), MUSIC_PHRASE_SECONDS);
  assert.equal(nextPhraseBoundary(8, 0, 4), 12);
});

test('music transitions wait for a stable state and switch on a phrase boundary', async () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine({ musicPhraseSeconds: 0.12, hysteresisSeconds: 0.015 });
    audio.updateWorldState({ hour: 12, weather: 'clear', health: 100 });
    assert.equal(audio.startAmbient(), true);
    assert.equal(audio.getDiagnostics().musicState, 'calm');

    audio.updateWorldState({ weather: 'storm' });
    assert.equal(audio.getDiagnostics().musicStateCandidate, 'storm');
    audio.updateWorldState({ weather: 'clear' });
    await wait(25);
    assert.equal(audio.getDiagnostics().pendingMusicState, null, 'a brief weather pulse is rejected by hysteresis');
    assert.equal(audio.getDiagnostics().musicState, 'calm');

    audio.updateWorldState({ weather: 'storm' });
    await wait(25);
    assert.equal(audio.getDiagnostics().pendingMusicState, 'storm');
    assert.equal(audio.getDiagnostics().musicState, 'calm', 'the active phrase is not interrupted');
    await wait(275);
    assert.equal(audio.getDiagnostics().musicState, 'storm', 'stable state is adopted at the next phrase boundary');

    audio.setMusicState('danger');
    assert.equal(audio.getDiagnostics().pendingMusicState, 'danger', 'critical states skip the debounce but remain phrase-synchronized');
    assert.equal(audio.getDiagnostics().musicState, 'storm');
    await wait(150);
    assert.equal(audio.getDiagnostics().musicState, 'danger');
    audio.stop();
  } finally {
    restore();
  }
});

test('discovery ducking has higher priority than routine cues and is restored after its envelope', async () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine({ musicPhraseSeconds: 0.12, hysteresisSeconds: 0 });
    audio.startAmbient();
    const context = FakeAudioContext.instances.at(-1);
    assert.equal(audio.duckForEvent(0.1, 0.48, AUDIO_DUCK_PRIORITY.action), true);
    audio.duckForEvent(0.15, 0.34, AUDIO_DUCK_PRIORITY.reveal);
    audio.duckForEvent(0.25, 0.9, AUDIO_DUCK_PRIORITY.action);
    assert.equal(audio.getDiagnostics().duckingPriority, AUDIO_DUCK_PRIORITY.reveal);
    assert.equal(audio.getDiagnostics().duckLevels.music, 0.34);
    assert.ok(Math.abs(audio.getDiagnostics().duckLevels.ambience - 0.22) < 1e-12);
    assert.equal(context.gains[2].gain.value, 0.34, 'the music bed is attenuated under the reveal cue');
    assert.ok(Math.abs(context.gains[5].gain.value - 0.22) < 1e-12, 'the ambience bed is ducked');
    assert.ok(Math.abs(context.gains[5].gain.value - 0.22) < 1e-12, 'the ambience bed is ducked');
    assert.equal(context.gains[3].gain.value, AUDIO_MIX_DEFAULTS.sfx, 'the important cue remains clear on the SFX bus');

    await wait(340);
    assert.equal(audio.getDiagnostics().ducking, false);
    assert.equal(audio.getDiagnostics().duckingPriority, 0);
    assert.equal(context.gains[2].gain.value, 1);
    audio.stop();
  } finally {
    restore();
  }
});

test('underwater state smoothly muffles music, action and ambience while retaining the surface mix', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine();
    audio.startAmbient();
    const context = FakeAudioContext.instances.at(-1);
    assert.equal(audio.setUnderwater(1), 1);
    assert.equal(audio.getDiagnostics().underwaterLevel, 1);
    for (const filter of context.filters.slice(0, 3)) {
      assert.equal(filter.frequency.value, 900, 'all category routes retain the existing underwater low-pass cutoff');
      assert.equal(filter.frequency.events.at(-1).constant, 0.32, 'muffling eases instead of snapping');
    }
    audio.setUnderwater(false);
    assert.equal(audio.getDiagnostics().underwaterLevel, 0);
    assert.equal(context.filters[0].frequency.value, 18000, 'surface frequency is restored');
    audio.stop();
  } finally {
    restore();
  }
});

test('ambience starts with persistent ocean, wind and positioned waterfall beds; spatial math is stable', () => {
  const restore = installFakeAudioContext();
  try {
    const audio = createAudioEngine({ seed: 99 });
    audio.updateWorldState({ position: { x: -73, y: 2, z: -103, heading: 90 }, hour: 6, weather: 'clear' });
    audio.startAmbient();
    const context = FakeAudioContext.instances.at(-1);
    assert.deepEqual(audio.getDiagnostics().ambienceBeds, ['ocean', 'wind', 'waterfall']);
    assert.ok(WATERFALL_AUDIO_POSITION.y > 35, 'the waterfall bed is positioned at the high Rainwood cascade, not sea level');
    assert.ok(Math.abs(context.listener.forwardX.value - 1) < 1e-12, 'listener orientation follows player heading');
    assert.ok(Math.abs(context.listener.forwardZ.value) < 1e-12);
    assert.equal(distance3D({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 12 }), 13);
    audio.stop();
  } finally {
    restore();
  }
});

test('meaningful environmental audio state changes create optional captions', () => {
  const previousSettings = get(settings);
  const restore = installFakeAudioContext();
  const audio = createAudioEngine();
  clearCaptions();
  settings.update((value) => ({ ...value, captionsEnabled: true }));
  try {
    audio.updateWorldState({ hour: 12, weather: 'clear', wildlifeAlert: false, fire: { lit: false }, diving: false });
    audio.startAmbient();
    audio.updateWorldState({ weather: 'storm', wildlifeAlert: true });
    let lines = get(captionState).map((caption) => caption.text);
    assert.ok(lines.includes('Storm winds rise and the surf grows louder.'));
    assert.ok(lines.includes('Wildlife moves nearby.'));

    audio.updateWorldState({ fire: { lit: true }, diving: true });
    lines = get(captionState).map((caption) => caption.text);
    assert.ok(lines.includes('A fire crackles nearby.'));
    assert.ok(lines.includes('The water muffles the sounds above.'));
  } finally {
    audio.stop();
    clearCaptions();
    settings.set(previousSettings);
    restore();
  }
});
