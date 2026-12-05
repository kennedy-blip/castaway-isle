import { writable } from 'svelte/store';
import { AUDIO_MIX_DEFAULTS, normalizeAudioMix } from '../engines/audioMix.js';
import { normalizeColorPalette } from '../engines/accessibility.js';
import { createDefaultInputBindings, normalizeInputBindings } from '../engines/inputBindings.js';
import { normalizeLocale } from '../i18n/index.js';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const numberOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const booleanOr = (value, fallback) => typeof value === 'boolean' ? value : fallback;

function systemPrefersReducedMotion() {
  try { return Boolean(globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); }
  catch { return false; }
}

export function mergeAudioSettings(current = {}, storedSettings = {}) {
  const saved = storedSettings && typeof storedSettings === 'object' ? storedSettings : {};
  const previous = current && typeof current === 'object' ? current : {};
  const merged = { ...previous, ...saved };
  const audioValue = (value, fallback) => numberOr(value, fallback);
  const mix = normalizeAudioMix({
    master: audioValue(merged.master ?? merged.volume, previous.volume ?? AUDIO_MIX_DEFAULTS.master),
    music: audioValue(merged.music ?? merged.musicVolume, previous.musicVolume ?? AUDIO_MIX_DEFAULTS.music),
    sfx: audioValue(merged.sfx ?? merged.sfxVolume, previous.sfxVolume ?? AUDIO_MIX_DEFAULTS.sfx),
    ambience: audioValue(merged.ambience ?? merged.ambienceVolume, previous.ambienceVolume ?? AUDIO_MIX_DEFAULTS.ambience)
  });
  return {
    ...merged,
    volume: mix.master,
    musicVolume: mix.music,
    sfxVolume: mix.sfx,
    ambienceVolume: mix.ambience,
    muted: booleanOr(merged.muted, Boolean(previous.muted))
  };
}

export function mergeAccessibleSettings(current = {}, storedSettings = {}, prefersReducedMotion = false) {
  const saved = storedSettings && typeof storedSettings === 'object' ? storedSettings : {};
  const previous = current && typeof current === 'object' ? current : {};
  const merged = mergeAudioSettings(previous, saved);
  const systemPreference = Boolean(prefersReducedMotion);
  const oldHoldModes = previous.holdModes && typeof previous.holdModes === 'object' ? previous.holdModes : {};
  const savedHoldModes = saved.holdModes && typeof saved.holdModes === 'object' ? saved.holdModes : {};
  const validHoldMode = (value, fallback) => value === 'hold' || value === 'toggle' ? value : fallback;
  const holdModes = {
    sprint: validHoldMode(savedHoldModes.sprint, validHoldMode(oldHoldModes.sprint, 'hold')),
    crouch: validHoldMode(savedHoldModes.crouch, validHoldMode(oldHoldModes.crouch, 'hold'))
  };
  const normalizedNumber = (key, fallback, minimum, maximum) => clamp(numberOr(saved[key], numberOr(previous[key], fallback)), minimum, maximum);
  const inputValue = saved.inputBindings ?? previous.inputBindings;
  const reducedMotionExplicit = booleanOr(saved.reducedMotionExplicit, typeof saved.reducedMotion === 'boolean');
  const reduceFlashesExplicit = booleanOr(saved.reduceFlashesExplicit, typeof saved.reduceFlashes === 'boolean');
  const cameraSwayExplicit = booleanOr(saved.cameraSwayExplicit, typeof saved.cameraSway === 'number');
  const reducedMotion = reducedMotionExplicit ? booleanOr(saved.reducedMotion, systemPreference) : systemPreference;
  const reduceFlashes = reduceFlashesExplicit ? booleanOr(saved.reduceFlashes, systemPreference) : systemPreference;

  return {
    ...merged,
    reducedMotion,
    reducedMotionExplicit,
    reduceFlashes,
    reduceFlashesExplicit,
    shakeStrength: normalizedNumber('shakeStrength', 45, 0, 100),
    captionsEnabled: booleanOr(saved.captionsEnabled, booleanOr(previous.captionsEnabled, true)),
    captionSize: normalizedNumber('captionSize', 100, 80, 200),
    captionLines: clamp(Math.round(numberOr(saved.captionLines, numberOr(previous.captionLines, 2))), 1, 3),
    captionSolidBackground: booleanOr(saved.captionSolidBackground, Boolean(previous.captionSolidBackground)),
    colorPalette: normalizeColorPalette(saved.colorPalette ?? previous.colorPalette ?? 'standard'),
    highContrast: booleanOr(saved.highContrast, Boolean(previous.highContrast)),
    uiScale: normalizedNumber('uiScale', 100, 80, 200),
    lookSensitivity: normalizedNumber('lookSensitivity', 0.0028, 0.001, 0.01),
    gamepadDeadzone: normalizedNumber('gamepadDeadzone', 0.16, 0, 0.45),
    inputBindings: normalizeInputBindings(inputValue),
    holdModes,
    monoAudio: booleanOr(saved.monoAudio, Boolean(previous.monoAudio)),
    cameraSway: cameraSwayExplicit ? clamp(numberOr(saved.cameraSway, numberOr(previous.cameraSway, 35)), 0, 100) : reducedMotion ? 0 : 35,
    cameraSwayExplicit,
    motionBlur: booleanOr(saved.motionBlur, Boolean(previous.motionBlur)),
    locale: normalizeLocale(saved.locale ?? previous.locale ?? 'en'),
    cloudSyncEnabled: booleanOr(saved.cloudSyncEnabled, Boolean(previous.cloudSyncEnabled)),
    cloudAnalyticsConsent: booleanOr(saved.cloudAnalyticsConsent, Boolean(previous.cloudAnalyticsConsent)),
    cloudLeaderboardEnabled: booleanOr(saved.cloudLeaderboardEnabled, Boolean(previous.cloudLeaderboardEnabled)),
    cloudDisplayName: typeof saved.cloudDisplayName === 'string'
      ? saved.cloudDisplayName.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 24)
      : typeof previous.cloudDisplayName === 'string' ? previous.cloudDisplayName : '',
    fieldOfView: normalizedNumber('fieldOfView', 60, 50, 100)
  };
}

const initialReducedMotion = systemPrefersReducedMotion();

export const settings = writable({
  preset: 'castaway',
  volume: 0.45,
  musicVolume: 0.34,
  sfxVolume: 0.82,
  ambienceVolume: 0.58,
  muted: false,
  quality: 'balanced',
  firstPerson: false,
  mobileFrame: false,
  showHints: true,
  fastCraft: false,
  peacefulWildlife: false,
  steadyWinds: false,
  shakeStrength: 45,
  reduceFlashes: initialReducedMotion,
  reduceFlashesExplicit: false,
  // A missing saved choice inherits the OS setting in mergeAccessibleSettings.
  reducedMotion: initialReducedMotion,
  reducedMotionExplicit: false,
  captionsEnabled: true,
  captionSize: 100,
  captionLines: 2,
  captionSolidBackground: false,
  colorPalette: 'standard',
  highContrast: false,
  uiScale: 100,
  lookSensitivity: 0.0028,
  gamepadDeadzone: 0.16,
  inputBindings: createDefaultInputBindings(),
  holdModes: { sprint: 'hold', crouch: 'hold' },
  monoAudio: false,
  cameraSway: initialReducedMotion ? 0 : 35,
  cameraSwayExplicit: false,
  motionBlur: false,
  locale: 'en',
  cloudSyncEnabled: false,
  cloudAnalyticsConsent: false,
  cloudLeaderboardEnabled: false,
  cloudDisplayName: '',
  fieldOfView: 60
});

if (typeof window !== 'undefined' && window.matchMedia) {
  try {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateFromSystemPreference = (event) => {
      const prefersReduced = Boolean(event.matches);
      settings.update((current) => ({
        ...current,
        reducedMotion: current.reducedMotionExplicit ? current.reducedMotion : prefersReduced,
        reduceFlashes: current.reduceFlashesExplicit ? current.reduceFlashes : prefersReduced,
        cameraSway: current.cameraSwayExplicit ? current.cameraSway : prefersReduced ? 0 : 35
      }));
    };
    if (motionPreference.addEventListener) motionPreference.addEventListener('change', updateFromSystemPreference);
    else motionPreference.addListener?.(updateFromSystemPreference);
  } catch { /* Reduced-motion media queries are optional in older browser shells. */ }
}
