import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { clearStore } from './idb.js';
import { enqueueSync, flushSyncQueue, syncQueueState } from './syncQueue.js';

test('legacy scoreboard entries stay local and are never posted to the public API', async () => {
  await clearStore('offline_sync_queue');
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { fetchCalls += 1; throw new Error('scoreboard must not be sent'); };
  try {
    await enqueueSync('scoreboard', { days: 8, landmarks: 4, ending: 'rescue' });
    const result = await flushSyncQueue();
    const state = get(syncQueueState);
    assert.equal(result.ok, true);
    assert.equal(fetchCalls, 0);
    assert.equal(state.pending, 0);
    assert.equal(state.localOnly, 1);
    assert.equal(state.items[0].status, 'local-only');
  } finally {
    globalThis.fetch = originalFetch;
    await clearStore('offline_sync_queue');
  }
});
