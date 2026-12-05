import { writable, get } from 'svelte/store';
import { getAllRecords, putRecord } from './idb.js';

export const syncQueueState = writable({ items: [], pending: 0, syncing: 0, done: 0, online: typeof navigator !== 'undefined' ? navigator.onLine : false, lastSync: null });
let flushing = false;
let backoffTimer;

async function refreshQueue() {
  const items = await getAllRecords('offline_sync_queue');
  const ordered = items.sort((a, b) => a.id - b.id);
  syncQueueState.update((state) => ({ ...state, items: ordered, pending: ordered.filter((item) => item.status === 'pending').length, syncing: ordered.filter((item) => item.status === 'syncing').length, done: ordered.filter((item) => item.status === 'done').length, online: typeof navigator !== 'undefined' ? navigator.onLine : false }));
  return ordered;
}

export async function enqueueSync(type, payload) {
  const entry = { type, payload, createdAt: Date.now(), retries: 0, status: 'pending', retryAt: 0 };
  await putRecord('offline_sync_queue', entry);
  await refreshQueue();
  if (typeof navigator !== 'undefined' && navigator.onLine) flushSyncQueue();
  return entry;
}

export async function flushSyncQueue({ endpoint = '/api/castaway_island' } = {}) {
  if (flushing || typeof navigator === 'undefined' || !navigator.onLine) return { ok: false, reason: 'offline or already syncing' };
  flushing = true;
  try {
    const items = await refreshQueue();
    for (const item of items) {
      if (item.status === 'done' || (item.retryAt && item.retryAt > Date.now())) continue;
      const syncing = { ...item, status: 'syncing' };
      await putRecord('offline_sync_queue', syncing);
      await refreshQueue();
      try {
        const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'sync', items: [{ id: item.id, type: item.type, payload: item.payload, createdAt: item.createdAt }] }) });
        if (!response.ok) throw new Error(`Server returned ${response.status}`);
        const result = await response.json();
        const accepted = Array.isArray(result.acks) ? result.acks.some((ack) => ack.id === item.id) : result.ok !== false;
        if (!accepted) throw new Error(result.error || 'Sync acknowledgement was missing.');
        await putRecord('offline_sync_queue', { ...syncing, status: 'done', completedAt: Date.now(), lastError: null });
      } catch (error) {
        const retries = (item.retries || 0) + 1;
        const delay = Math.min(300000, 1000 * (2 ** Math.min(retries, 8)));
        await putRecord('offline_sync_queue', { ...syncing, status: 'pending', retries, retryAt: Date.now() + delay, lastError: error.message });
      }
      await refreshQueue();
    }
    syncQueueState.update((state) => ({ ...state, lastSync: Date.now() }));
    return { ok: true };
  } finally { flushing = false; }
}

export function setupSyncListeners() {
  if (typeof window === 'undefined') return () => {};
  const online = () => { syncQueueState.update((state) => ({ ...state, online: true })); flushSyncQueue(); };
  const offline = () => syncQueueState.update((state) => ({ ...state, online: false }));
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);
  refreshQueue();
  backoffTimer = setInterval(() => { if (navigator.onLine) flushSyncQueue(); }, 15000);
  return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); clearInterval(backoffTimer); };
}

export async function queueSnapshot() { return refreshQueue(); }
