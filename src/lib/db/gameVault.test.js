import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { saveCurrentState, restoreGame } from './gameVault.js';
import { getRecord } from './idb.js';
import { gameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';

test('audio and accessibility settings are saved to and restored from the existing profile vault', async () => {
  const initialSettings = get(settings);
  const initialGame = get(gameState);
  const accessibilitySettings = {
    captionsEnabled: false,
    captionSize: 165,
    colorPalette: 'deuteranopia',
    highContrast: true,
    uiScale: 150,
    lookSensitivity: 0.006,
    gamepadDeadzone: 0.24,
    holdModes: { sprint: 'toggle', crouch: 'hold' },
    monoAudio: true,
    reducedMotion: false,
    reducedMotionExplicit: true,
    reduceFlashes: true,
    reduceFlashesExplicit: true,
    cameraSway: 67,
    cameraSwayExplicit: true,
    motionBlur: true,
    fieldOfView: 78
  };
  try {
    gameState.patch({ companion: { species: 'dog', mode: 'stay' } });
    settings.set({
      ...initialSettings,
      volume: 0.67,
      musicVolume: 0.29,
      sfxVolume: 0.51,
      ambienceVolume: 0.88,
      ...accessibilitySettings
    });
    await saveCurrentState();
    const savedWorld = await getRecord('island_worlds', 'primary');
    assert.deepEqual(savedWorld.game.companion, { species: 'dog', mode: 'stay' });
    const profile = await getRecord('castaway_profile', 'main');
    assert.deepEqual(
      [profile.settings.volume, profile.settings.musicVolume, profile.settings.sfxVolume, profile.settings.ambienceVolume],
      [0.67, 0.29, 0.51, 0.88]
    );
    for (const [key, value] of Object.entries(accessibilitySettings)) {
      assert.deepEqual(profile.settings[key], value, `saved ${key}`);
    }

    settings.set(initialSettings);
    gameState.patch({ companion: null });
    await restoreGame();
    assert.deepEqual(get(gameState).companion, { species: 'dog', mode: 'stay' });
    const restored = get(settings);
    assert.deepEqual(
      [restored.volume, restored.musicVolume, restored.sfxVolume, restored.ambienceVolume],
      [0.67, 0.29, 0.51, 0.88]
    );
    for (const [key, value] of Object.entries(accessibilitySettings)) {
      assert.deepEqual(restored[key], value, `restored ${key}`);
    }
  } finally {
    settings.set(initialSettings);
    gameState.set(initialGame);
  }
});
