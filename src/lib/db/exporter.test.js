import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { createSavePayload, importSaveFile } from './exporter.js';
import { gameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';

test('accessible settings are included in save exports and normalized when imported', async () => {
  const initialSettings = get(settings);
  const initialGame = get(gameState);
  try {
    gameState.patch({ companion: { species: 'cat', mode: 'stay' } });
    settings.set({
      ...initialSettings,
      captionsEnabled: false,
      captionSize: 175,
      colorPalette: 'tritanopia',
      highContrast: true,
      uiScale: 160,
      inputBindings: {
        ...initialSettings.inputBindings,
        keyboard: { ...initialSettings.inputBindings.keyboard, moveForward: 'KeyI' }
      },
      holdModes: { sprint: 'toggle', crouch: 'hold' },
      monoAudio: true,
      reducedMotion: true,
      reducedMotionExplicit: true,
      reduceFlashes: true,
      reduceFlashesExplicit: true,
      cameraSway: 0,
      cameraSwayExplicit: true,
      fieldOfView: 82
    });

    const payload = await createSavePayload();
    assert.deepEqual(payload.game.companion, { species: 'cat', mode: 'stay' });
    assert.equal(payload.settings.captionsEnabled, false);
    assert.equal(payload.settings.captionSize, 175);
    assert.equal(payload.settings.colorPalette, 'tritanopia');
    assert.equal(payload.settings.uiScale, 160);
    assert.equal(payload.settings.inputBindings.keyboard.moveForward, 'KeyI');
    assert.deepEqual(payload.settings.holdModes, { sprint: 'toggle', crouch: 'hold' });
    assert.equal(payload.settings.monoAudio, true);
    assert.equal(payload.settings.reducedMotionExplicit, true);
    assert.equal(payload.settings.fieldOfView, 82);

    payload.settings.captionSize = 500;
    payload.settings.colorPalette = 'unknown-palette';
    payload.settings.fieldOfView = 120;
    settings.set(initialSettings);
    const file = { text: async () => JSON.stringify(payload) };
    await importSaveFile(file);

    const restored = get(settings);
    assert.equal(restored.captionsEnabled, false);
    assert.equal(restored.captionSize, 200);
    assert.equal(restored.colorPalette, 'standard');
    assert.equal(restored.uiScale, 160);
    assert.equal(restored.inputBindings.keyboard.moveForward, 'KeyI');
    assert.deepEqual(restored.holdModes, { sprint: 'toggle', crouch: 'hold' });
    assert.equal(restored.monoAudio, true);
    assert.equal(restored.reducedMotion, true);
    assert.equal(restored.reducedMotionExplicit, true);
    assert.equal(restored.fieldOfView, 100);
    assert.deepEqual(get(gameState).companion, { species: 'cat', mode: 'stay' });

    const legacyPayload = structuredClone(payload);
    delete legacyPayload.game.companion;
    gameState.patch({ companion: { species: 'dog', mode: 'follow' } });
    await importSaveFile({ text: async () => JSON.stringify(legacyPayload) });
    assert.deepEqual(get(gameState).companion, { species: 'dog', mode: 'follow' }, 'an older save without companion state receives the default dog');
  } finally {
    settings.set(initialSettings);
    gameState.set(initialGame);
  }
});
