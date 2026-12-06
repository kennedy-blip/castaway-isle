import { get } from 'svelte/store';
import { gameState } from '../stores/game.js';
import { migrateMysteryProgress } from '../engines/mystery.js';
import { reconcileRetentionProgress } from '../engines/retention.js';
import { normalizeCompanion } from '../engines/companionAI.js';
import { mergeAccessibleSettings, settings } from '../stores/settings.js';
import { theme } from '../stores/theme.js';
import { role } from '../stores/role.js';

async function serialize(value) {
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    const bytes = new Uint8Array(await value.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { __castawayBlob: true, type: value.type, data: btoa(binary) };
  }
  if (Array.isArray(value)) return Promise.all(value.map(serialize));
  if (value && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await serialize(item)]));
    return Object.fromEntries(entries);
  }
  return value;
}

function restore(value) {
  if (Array.isArray(value)) return value.map(restore);
  if (value && typeof value === 'object') {
    if (value.__castawayBlob) {
      const binary = atob(value.data);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      return new Blob([bytes], { type: value.type || 'application/octet-stream' });
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, restore(item)]));
  }
  return value;
}

export async function createSavePayload(extra = {}) {
  const payload = {
    format: 'CASTAWAY-ISLE-SAVE',
    version: 1,
    createdAt: new Date().toISOString(),
    role: get(role),
    theme: get(theme),
    settings: get(settings),
    game: { ...get(gameState), companion: normalizeCompanion(get(gameState).companion) },
    ...extra
  };
  return serialize(payload);
}

export async function downloadSave(extra = {}) {
  const payload = await createSavePayload(extra);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `castaway-isle-day-${get(gameState).day}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return { bytes: blob.size, file: link.download };
}

export async function importSaveFile(file) {
  return importSavePayload(JSON.parse(await file.text()));
}

export function importSavePayload(serializedPayload) {
  const payload = restore(serializedPayload);
  if (payload.format !== 'CASTAWAY-ISLE-SAVE' || !payload.game) throw new Error('This is not a Castaway Isle save file.');
  gameState.set({
    ...get(gameState),
    ...reconcileRetentionProgress(migrateMysteryProgress(payload.game)),
    companion: normalizeCompanion(payload.game.companion),
    gameReady: true
  });
  if (payload.settings) {
    const prefersReducedMotion = typeof window !== 'undefined'
      && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    settings.set(mergeAccessibleSettings(get(settings), payload.settings, prefersReducedMotion));
  }
  if (payload.theme) theme.set(payload.theme);
  if (payload.role) role.set(payload.role);
  return payload;
}

export function printSurvivalLog() {
  if (typeof window === 'undefined') return false;
  window.print();
  return true;
}
