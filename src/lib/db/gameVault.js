import { get } from 'svelte/store';
import { gameState, initialGameState } from '../stores/game.js';
import { migrateMysteryProgress, normalizeMysteryJournal } from '../engines/mystery.js';
import { reconcileRetentionProgress } from '../engines/retention.js';
import { companionOrDefault } from '../engines/companionAI.js';
import { HARBOR_PLAYER_START } from '../engines/harborFerry.js';
import { flushPendingRetentionEvents, recordRetentionEvent } from '../engines/retentionRuntime.js';
import { mergeAccessibleSettings, settings } from '../stores/settings.js';
import { theme } from '../stores/theme.js';
import { role } from '../stores/role.js';
import { getRecord, putRecord, getAllStores, storageMode, openDatabase } from './idb.js';
import { setupSyncListeners } from './syncQueue.js';
import { createSavePayload } from './exporter.js';

let saveTimer;
let settingsSaveTimer;
let detachSync;
let detachSettings;
let lastSavedAt = 0;
let active = false;
let cloudSaveChain = Promise.resolve();

function queueCloudBackup() {
  if (!get(settings).cloudSyncEnabled || typeof window === 'undefined') return;
  cloudSaveChain = cloudSaveChain.then(async () => {
    if (!get(settings).cloudSyncEnabled) return;
    const cloud = await import('./cloudSync.js');
    if (!await cloud.isCloudAccountConnected()) return;
    await cloud.saveCloudSnapshot(await createSavePayload());
  }).catch((error) => {
    console.warn('Cloud backup is waiting for a successful retry:', error?.message || error);
  });
}

function migrateLegacyHarborSpawn(game) {
  const player = game?.player;
  if (!player || game.raft?.aboard || game.rowboat?.aboard || game.ferry?.playerAboard) return game;
  const x = Number.isFinite(player.x) ? player.x : 0;
  const z = Number.isFinite(player.z) ? player.z : 235;
  const heading = ((Number(player.heading) || 0) % 360 + 360) % 360;
  const untouchedStart = Math.hypot(x, z - 235) < 0.75 && (heading < 1 || heading > 359);
  if (!untouchedStart || player.swimming || player.diving) return game;
  return {
    ...game,
    player: { ...player, ...HARBOR_PLAYER_START, y: 0, grounded: true, swimming: false, diving: false }
  };
}

export async function restoreGame() {
  await openDatabase();
  const [profile, world] = await Promise.all([getRecord('castaway_profile', 'main'), getRecord('island_worlds', 'primary')]);
  const prefersReducedMotion = typeof window !== 'undefined'
    && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  settings.update((current) => mergeAccessibleSettings(current, profile?.settings, prefersReducedMotion));
  if (profile) {
    if (profile.theme) theme.set(profile.theme);
    if (profile.role) role.set(profile.role);
  }
  if (world?.game) gameState.set({
    ...structuredClone(initialGameState),
    ...migrateLegacyHarborSpawn(reconcileRetentionProgress(migrateMysteryProgress(world.game))),
    companion: companionOrDefault(world.game.companion),
    gameReady: false
  });
  return { profile, world, storage: storageMode() };
}

export async function saveCurrentState() {
  const state = get(gameState);
  const savedGame = { ...state, companion: companionOrDefault(state.companion) };
  const profile = {
    id: 'main', role: get(role), theme: get(theme), preset: state.preset, settings: get(settings),
    achievements: (state.retention?.achievementUnlocks || []).map((item) => item.id),
    discoveredLandmarks: state.discovered, controls: 'wasd-pointer-touch', updatedAt: Date.now()
  };
  const world = { slot: 'primary', seed: 'isle-41', time: state.clock, weather: state.weather, game: savedGame, updatedAt: Date.now() };
  const builds = { id: 'primary', pieces: state.built, raft: state.raft, updatedAt: Date.now() };
  const journal = { ...normalizeMysteryJournal(state.journal), id: 1, discovered: state.discovered, day: state.day, updatedAt: Date.now() };
  await Promise.all([putRecord('castaway_profile', profile), putRecord('island_worlds', world), putRecord('camp_builds', builds), putRecord('journal_logs', journal)]);
  lastSavedAt = Date.now();
  queueCloudBackup();
  return lastSavedAt;
}

export async function exportAllVaultData() { return getAllStores(); }
export function getLastSavedAt() { return lastSavedAt; }

export function startGameVault({ restore = true } = {}) {
  if (active || typeof window === 'undefined') return () => {};
  active = true;
  const restored = restore
    ? restoreGame().catch((error) => console.warn('Save restore is using fresh island state:', error))
    : Promise.resolve();
  detachSync = setupSyncListeners();
  const save = () => saveCurrentState().catch((error) => console.warn('Autosave failed:', error));
  let sessionActive = false;
  const startSession = () => {
    if (sessionActive || document.visibilityState === 'hidden') return;
    sessionActive = true;
    recordRetentionEvent('session_start');
    void flushPendingRetentionEvents();
  };
  const endSession = (reason = 'hidden') => {
    if (!sessionActive) return;
    sessionActive = false;
    recordRetentionEvent('session_end', { reason });
  };
  restored.then(() => {
    if (!active) return;
    if (document.visibilityState !== 'hidden') startSession();
    let initialEmission = true;
    detachSettings = settings.subscribe(() => {
      if (initialEmission) { initialEmission = false; return; }
      clearTimeout(settingsSaveTimer);
      settingsSaveTimer = setTimeout(save, 650);
    });
  });
  saveTimer = setInterval(save, 30000);
  const visibility = () => {
    if (document.visibilityState === 'hidden') { endSession('hidden'); save(); }
    else { startSession(); void flushPendingRetentionEvents(); }
  };
  const pageExit = () => { endSession('pagehide'); save(); };
  const online = () => { void flushPendingRetentionEvents(); };
  window.addEventListener('beforeunload', pageExit);
  window.addEventListener('pagehide', pageExit);
  window.addEventListener('online', online);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    active = false;
    endSession('unmount');
    clearInterval(saveTimer);
    clearTimeout(settingsSaveTimer);
    detachSync?.();
    detachSettings?.();
    window.removeEventListener('beforeunload', pageExit);
    window.removeEventListener('pagehide', pageExit);
    window.removeEventListener('online', online);
    document.removeEventListener('visibilitychange', visibility);
    save();
  };
}
