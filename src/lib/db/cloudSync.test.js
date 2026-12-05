import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cloudSyncConfigured,
  fetchCloudLeaderboard,
  saveCloudSnapshot,
  submitCloudAnalytics,
  submitCloudScore
} from './cloudSync.js';

test('cloud integration stays disabled when a public Supabase build config is absent', async () => {
  assert.equal(cloudSyncConfigured, false);
  assert.deepEqual(await fetchCloudLeaderboard(), []);
  assert.equal(await submitCloudAnalytics([]), 0);
});

test('cloud write paths reject unsafe score and save payloads before networking', async () => {
  await assert.rejects(
    submitCloudScore({ days: -1, landmarks: 2, ending: 'signal', displayName: 'Castaway' }),
    /Survival days are outside the allowed range/
  );
  await assert.rejects(saveCloudSnapshot({ format: 'NOT-A-SAVE', game: {} }), /snapshot is incomplete/);
  await assert.rejects(
    submitCloudScore({ days: 1, landmarks: 9, ending: 'exploring', displayName: 'Castaway' }),
    /Landmark count is outside the allowed range/
  );
});
