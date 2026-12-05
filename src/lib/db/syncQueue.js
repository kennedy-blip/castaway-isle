import { writable } from 'svelte/store';
import { getAllRecords, putRecord } from './idb.js';

export const syncQueueState = writable({ items: [], pending: 0, syncing: 0, done: 0, localOnly: 0, rejected: 0, online: typeof navigator !== 'undefined' ? navigator.onLine : false, lastSync: null });
const LOCAL_ONLY_TYPES = new Set(['scoreboard']);
const LOCAL_ONLY_MESSAGE = 'Remote score sync is paused until an authenticated submission service exists; this save stays on this device.';
let flushing = false;
let backoffTimer;

async function refreshQueue() {
  const items = await getAllRecords('offline_sync_queue');
  const ordered = items.sort((a, b) => a.id - b.id);
  syncQueueState.update((state) => ({
    ...state,
    items: ordered,
    pending: ordered.filter((item) => item.status === 'pending').length,
    syncing: ordered.filter((item) => item.status === 'syncing').length,
    done: ordered.filter((item) => item.status === 'done').length,
    localOnly: ordered.filter((item) => item.status === 'local-only').length,
    rejected: ordered.filter((item) => item.status === 'rejected').length,
    online: typeof navigator !== 'undefined' ? navigator.onLine : false
  }));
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
  if (flushing || typeof navigator === 'undefined') return { ok: false, reason: 'unavailable or already syncing' };
  flushing = true;
  try {
    const items = await refreshQueue();
    for (const item of items) {
      if (['done', 'local-only', 'rejected'].includes(item.status) || (item.retryAt && item.retryAt > Date.now())) continue;

      // A score generated entirely by the client is a claim, not a trusted result.
      // Retire legacy queue items locally rather than sending them to a public API.
      if (LOCAL_ONLY_TYPES.has(item.type)) {
        await putRecord('offline_sync_queue', {
          ...item,
          status: 'local-only',
          retryAt: 0,
          completedAt: Date.now(),
          lastError: LOCAL_ONLY_MESSAGE
        });
        await refreshQueue();
        continue;
      }

      if (!navigator.onLine) break;
      const syncing = { ...item, status: 'syncing' };
      await putRecord('offline_sync_queue', syncing);
      await refreshQueue();
      let nextItem;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ operation: 'sync', items: [{ id: item.id, type: item.type, payload: item.payload, createdAt: item.createdAt }] })
        });
        let result = {};
        try { result = await response.json(); } catch { /* Non-JSON failures are handled by status below. */ }
        if (!response.ok) {
          const message = typeof result.error === 'string' ? result.error : `Server returned ${response.status}`;
          const permanent = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
          if (permanent) {
            nextItem = { ...syncing, status: 'rejected', retryAt: 0, completedAt: Date.now(), lastError: message };
          } else {
            throw new Error(message);
          }
        } else {
          const accepted = Array.isArray(result.acks) ? result.acks.some((ack) => ack.id === item.id) : result.ok !== false;
          if (!accepted) throw new Error(result.error || 'Sync acknowledgement was missing.');
          nextItem = { ...syncing, status: 'done', completedAt: Date.now(), lastError: null };
        }
      } catch (error) {
        const retries = (item.retries || 0) + 1;
        const delay = Math.min(300000, 1000 * (2 ** Math.min(retries, 8)));
        nextItem = { ...syncing, status: 'pending', retries, retryAt: Date.now() + delay, lastError: error.message || 'Sync failed.' };
      }
      await putRecord('offline_sync_queue', nextItem);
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
