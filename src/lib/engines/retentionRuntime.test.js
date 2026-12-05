import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { flushPendingRetentionEvents } from './retentionRuntime.js';
import { createRetentionState } from './retention.js';
import { gameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';

test('funnel events stay on-device until analytics consent and a receiver are both available', async () => {
  const initialSettings = get(settings);
  const initialGame = get(gameState);
  try {
    gameState.set({ ...initialGame, retention: createRetentionState() });
    settings.set({ ...initialSettings, cloudAnalyticsConsent: false });
    assert.equal(await flushPendingRetentionEvents(), 0);

    settings.set({ ...initialSettings, cloudAnalyticsConsent: true });
    assert.equal(await flushPendingRetentionEvents(), 0);
  } finally {
    settings.set(initialSettings);
    gameState.set(initialGame);
  }
});
