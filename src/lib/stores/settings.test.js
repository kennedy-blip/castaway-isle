import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { mergeAccessibleSettings, mergeAudioSettings, settings } from './settings.js';

test('camera shake keeps a moderate default and accessibility toggles start off', () => {
  const defaults = get(settings);
  assert.equal(defaults.shakeStrength, 45);
  assert.equal(defaults.reducedMotion, false);
  assert.equal(defaults.reduceFlashes, false);
});

test('system reduced-motion preference fills accessibility options missing from an older save', () => {
  const resolved = mergeAccessibleSettings(
    { ...get(settings), volume: 0.45 },
    { volume: 0.8, firstPerson: true },
    true
  );
  assert.equal(resolved.volume, 0.8);
  assert.equal(resolved.firstPerson, true);
  assert.equal(resolved.reducedMotion, true);
  assert.equal(resolved.reduceFlashes, true);
});

test('explicit saved accessibility preferences take precedence over the system preference', () => {
  const resolved = mergeAccessibleSettings(
    get(settings),
    { reducedMotion: false, reduceFlashes: true },
    true
  );
  assert.equal(resolved.reducedMotion, false);
  assert.equal(resolved.reduceFlashes, true);
});

test('per-category audio levels survive settings merges and unsafe values are clamped', () => {
  const defaults = get(settings);
  const resolved = mergeAudioSettings(defaults, {
    volume: 0.8,
    musicVolume: 1.4,
    sfxVolume: -0.5,
    ambienceVolume: 0.25,
    muted: true
  });
  assert.deepEqual(
    [resolved.volume, resolved.musicVolume, resolved.sfxVolume, resolved.ambienceVolume],
    [0.8, 1, 0, 0.25]
  );
  assert.equal(resolved.muted, true);
});

test('older saves keep current category defaults and malformed levels fall back safely', () => {
  const resolved = mergeAudioSettings({ ...get(settings), musicVolume: 0.6 }, { volume: 0.6, musicVolume: 'not-a-level' });
  assert.equal(resolved.volume, 0.6);
  assert.equal(resolved.musicVolume, 0.6);
  assert.equal(resolved.sfxVolume, 0.82);
  assert.equal(resolved.ambienceVolume, 0.58);
});

test('accessibility preferences default captions to on, use two lines, and keep all scaling ranges bounded', () => {
  const defaults = get(settings);
  assert.equal(defaults.captionsEnabled, true);
  assert.equal(defaults.captionLines, 2);
  assert.equal(defaults.captionSize, 100);
  assert.equal(defaults.uiScale, 100);
  assert.equal(defaults.monoAudio, false);

  const resolved = mergeAccessibleSettings(defaults, {
    captionsEnabled: false,
    captionSize: 240,
    captionLines: 7,
    uiScale: 60,
    fieldOfView: 110,
    cameraSway: -20,
    gamepadDeadzone: 0.8,
    lookSensitivity: 0.0001,
    monoAudio: true,
    highContrast: true
  });
  assert.equal(resolved.captionsEnabled, false);
  assert.equal(resolved.captionSize, 200);
  assert.equal(resolved.captionLines, 3);
  assert.equal(resolved.uiScale, 80);
  assert.equal(resolved.fieldOfView, 100);
  assert.equal(resolved.cameraSway, 0);
  assert.equal(resolved.gamepadDeadzone, 0.45);
  assert.equal(resolved.lookSensitivity, 0.001);
  assert.equal(resolved.monoAudio, true);
  assert.equal(resolved.highContrast, true);
});

test('saved palettes, mono audio, and custom control bindings survive the profile merge', () => {
  const defaults = get(settings);
  const resolved = mergeAccessibleSettings(defaults, {
    colorPalette: 'protanopia',
    monoAudio: true,
    holdModes: { sprint: 'toggle', crouch: 'hold' },
    inputBindings: {
      keyboard: { moveForward: 'KeyI', interact: 'KeyK' },
      gamepad: { axes: { moveX: 4 }, buttons: { sprint: 7 } }
    }
  });
  assert.equal(resolved.colorPalette, 'protanopia');
  assert.equal(resolved.monoAudio, true);
  assert.deepEqual(resolved.holdModes, { sprint: 'toggle', crouch: 'hold' });
  assert.equal(resolved.inputBindings.keyboard.moveForward, 'KeyI');
  assert.equal(resolved.inputBindings.keyboard.interact, 'KeyK');
  assert.equal(resolved.inputBindings.gamepad.axes.moveX, 4);
  assert.equal(resolved.inputBindings.gamepad.buttons.sprint, 7);
});

test('missing camera-sway preference follows system reduced motion, while an explicit saved value persists', () => {
  const defaults = get(settings);
  const systemResolved = mergeAccessibleSettings(defaults, {}, true);
  assert.equal(systemResolved.reducedMotion, true);
  assert.equal(systemResolved.cameraSway, 0);

  const savedResolved = mergeAccessibleSettings(defaults, { reducedMotion: false, cameraSway: 67 }, true);
  assert.equal(savedResolved.reducedMotion, false);
  assert.equal(savedResolved.cameraSway, 67);
});

test('new system-following preferences track the OS until the player explicitly chooses a value', () => {
  const defaults = get(settings);
  const followingSystem = mergeAccessibleSettings(defaults, {
    reducedMotion: false,
    reducedMotionExplicit: false,
    reduceFlashes: false,
    reduceFlashesExplicit: false,
    cameraSway: 35,
    cameraSwayExplicit: false
  }, true);
  assert.equal(followingSystem.reducedMotion, true);
  assert.equal(followingSystem.reduceFlashes, true);
  assert.equal(followingSystem.cameraSway, 0);

  const explicitChoice = mergeAccessibleSettings(defaults, {
    reducedMotion: false,
    reducedMotionExplicit: true,
    reduceFlashes: false,
    reduceFlashesExplicit: true,
    cameraSway: 42,
    cameraSwayExplicit: true
  }, true);
  assert.equal(explicitChoice.reducedMotion, false);
  assert.equal(explicitChoice.reduceFlashes, false);
  assert.equal(explicitChoice.cameraSway, 42);
});

test('cloud save, leaderboard, and analytics remain opt-in and player labels are bounded', () => {
  const defaults = get(settings);
  assert.equal(defaults.cloudSyncEnabled, false);
  assert.equal(defaults.cloudAnalyticsConsent, false);
  assert.equal(defaults.cloudLeaderboardEnabled, false);

  const resolved = mergeAccessibleSettings(defaults, {
    cloudSyncEnabled: true,
    cloudAnalyticsConsent: true,
    cloudLeaderboardEnabled: true,
    cloudDisplayName: '  K3nny! / Island  '
  });
  assert.equal(resolved.cloudSyncEnabled, true);
  assert.equal(resolved.cloudAnalyticsConsent, true);
  assert.equal(resolved.cloudLeaderboardEnabled, true);
  assert.equal(resolved.cloudDisplayName, 'K3nny  Island');
});
