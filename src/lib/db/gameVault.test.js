import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { saveCurrentState, restoreGame } from './gameVault.js';
import { getRecord, putRecord } from './idb.js';
import { gameState, initialGameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';
import { HARBOR_PLAYER_START } from '../engines/harborFerry.js';

test('audio, accessibility settings, and the selected companion persist through the profile vault', async () => {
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
    gameState.patch({ companion: { species: 'cat', mode: 'stay' } });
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
    assert.deepEqual(savedWorld.game.companion, { species: 'cat', mode: 'stay' });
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
    assert.deepEqual(get(gameState).companion, { species: 'cat', mode: 'stay' });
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

test('legacy untouched harbor starts move onto the lower pier approach where the boats are visible', async () => {
  const initialSettings = get(settings);
  const initialGame = get(gameState);
  try {
    const legacy = structuredClone(initialGameState);
    legacy.day = 2;
    legacy.player = { ...legacy.player, x: 0, y: 5.95, z: 235, heading: 0 };
    await putRecord('island_worlds', { slot: 'primary', game: legacy, updatedAt: Date.now() });
    await restoreGame();
    const player = get(gameState).player;
    assert.deepEqual(
      { x: player.x, y: player.y, z: player.z, heading: player.heading },
      { x: HARBOR_PLAYER_START.x, y: 0, z: HARBOR_PLAYER_START.z, heading: HARBOR_PLAYER_START.heading }
    );

    const progressed = { ...legacy, day: 2, player: { ...legacy.player, x: 16, z: 210, heading: 90 } };
    await putRecord('island_worlds', { slot: 'primary', game: progressed, updatedAt: Date.now() });
    await restoreGame();
    assert.deepEqual(
      { x: get(gameState).player.x, z: get(gameState).player.z, heading: get(gameState).player.heading },
      { x: 16, z: 210, heading: 90 },
      'progressed saves retain their position and heading'
    );
  } finally {
    settings.set(initialSettings);
    gameState.set(initialGame);
  }
});

test('legacy saves without a companion migrate to the default dog and null choices cannot remove the default on save', async () => {
  const initialSettings = get(settings);
  const initialGame = get(gameState);
  try {
    const legacy = structuredClone(initialGameState);
    delete legacy.companion;
    await putRecord('island_worlds', { slot: 'primary', game: legacy, updatedAt: Date.now() });
    await restoreGame();
    assert.deepEqual(get(gameState).companion, { species: 'dog', mode: 'follow' });

    gameState.patch({ companion: null });
    await saveCurrentState();
    const migrated = await getRecord('island_worlds', 'primary');
    assert.deepEqual(migrated.game.companion, { species: 'dog', mode: 'follow' });
  } finally {
    settings.set(initialSettings);
    gameState.set(initialGame);
  }
});
