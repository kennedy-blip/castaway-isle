import { get } from 'svelte/store';
import { gameState, initialGameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';
import { theme } from '../stores/theme.js';
import { role } from '../stores/role.js';
import { getRecord, putRecord, getAllStores, storageMode, openDatabase } from './idb.js';
import { setupSyncListeners, enqueueSync } from './syncQueue.js';

let saveTimer;
let detachSync;
let lastSavedAt = 0;
let lastScoreKey = '';
let active = false;

export async function restoreGame() {
  await openDatabase();
  const [profile, world] = await Promise.all([getRecord('castaway_profile', 'main'), getRecord('island_worlds', 'primary')]);
  if (profile) {
    if (profile.settings) settings.set({ ...get(settings), ...profile.settings });
    if (profile.theme) theme.set(profile.theme);
    if (profile.role) role.set(profile.role);
  }
  if (world?.game) gameState.set({ ...structuredClone(initialGameState), ...world.game, gameReady: false });
  return { profile, world, storage: storageMode() };
}

export async function saveCurrentState({ enqueueScore = true } = {}) {
  const state = get(gameState);
  const profile = { id: 'main', role: get(role), theme: get(theme), preset: state.preset, settings: get(settings), achievements: state.discovered, controls: 'wasd-pointer-touch', updatedAt: Date.now() };
  const world = { slot: 'primary', seed: 'isle-41', time: state.clock, weather: state.weather, game: state, updatedAt: Date.now() };
  const builds = { id: 'primary', pieces: state.built, raft: state.raft, updatedAt: Date.now() };
  const journal = { id: 1, notes: state.journal.notes, entries: state.journal.entries, screenshots: state.journal.screenshots, discovered: state.discovered, day: state.day, updatedAt: Date.now() };
  await Promise.all([putRecord('castaway_profile', profile), putRecord('island_worlds', world), putRecord('camp_builds', builds), putRecord('journal_logs', journal)]);
  lastSavedAt = Date.now();
  const scoreKey = `${state.day}:${state.discovered.length}:${state.ending || 'exploring'}`;
  if (enqueueScore && scoreKey !== lastScoreKey) {
    lastScoreKey = scoreKey;
    await enqueueSync('scoreboard', { days: state.day, landmarks: state.discovered.length, ending: state.ending || 'exploring' });
  }
  return lastSavedAt;
}

export async function exportAllVaultData() { return getAllStores(); }
export function getLastSavedAt() { return lastSavedAt; }

export function startGameVault({ restore = true } = {}) {
  if (active || typeof window === 'undefined') return () => {};
  active = true;
  if (restore) restoreGame().catch((error) => console.warn('Save restore is using fresh island state:', error));
  detachSync = setupSyncListeners();
  const save = () => saveCurrentState({ enqueueScore: false }).catch((error) => console.warn('Autosave failed:', error));
  saveTimer = setInterval(save, 30000);
  const visibility = () => { if (document.visibilityState === 'hidden') save(); };
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    active = false;
    clearInterval(saveTimer);
    detachSync?.();
    window.removeEventListener('beforeunload', save);
    document.removeEventListener('visibilitychange', visibility);
    save();
  };
}
