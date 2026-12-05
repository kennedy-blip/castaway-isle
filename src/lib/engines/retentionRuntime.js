import { get } from 'svelte/store';
import { gameState } from '../stores/game.js';
import { ACHIEVEMENTS, applyRetentionEvent, normalizeRetentionState, ONBOARDING_MISSIONS } from './retention.js';
import { settings } from '../stores/settings.js';

const ANALYTICS_ENDPOINT = (import.meta.env?.VITE_ANALYTICS_ENDPOINT || '').trim();
const SUPABASE_ANALYTICS_CONFIGURED = Boolean(
  String(import.meta.env?.VITE_SUPABASE_URL || '').trim()
  && String(import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim()
);
let flushInFlight = null;
let announcementQueued = false;
const pendingUnlockNotices = new Map();

function queueUnlockNotice(completedMissions, unlockedAchievements) {
  for (const completion of completedMissions) {
    const mission = ONBOARDING_MISSIONS.find((item) => item.id === completion.id);
    if (mission) pendingUnlockNotices.set(`mission:${mission.id}`, `Field note earned: ${mission.reward.title}`);
  }
  for (const unlock of unlockedAchievements) {
    const achievement = ACHIEVEMENTS.find((item) => item.id === unlock.id);
    if (achievement) pendingUnlockNotices.set(`achievement:${achievement.id}`, `Achievement: ${achievement.title}`);
  }
  if (!pendingUnlockNotices.size || announcementQueued) return;
  announcementQueued = true;
  queueMicrotask(() => {
    announcementQueued = false;
    const notices = [...pendingUnlockNotices.values()];
    pendingUnlockNotices.clear();
    const visible = notices.slice(0, 2);
    const remainder = notices.length - visible.length;
    gameState.notify(`${visible.join(' · ')}${remainder > 0 ? ` · +${remainder} more` : ''}`, 'success');
  });
}

/** Record gameplay/lifecycle events locally first; an unset endpoint never blocks play. */
export function recordRetentionEvent(name, properties = {}, now = Date.now()) {
  let result;
  gameState.update((state) => {
    result = applyRetentionEvent(state, name, properties, now);
    return result.state;
  });
  if (!result) return null;
  queueUnlockNotice(result.completedMissions, result.unlockedAchievements);
  if (result.events.length && get(settings).cloudAnalyticsConsent && (ANALYTICS_ENDPOINT || SUPABASE_ANALYTICS_CONFIGURED)) {
    void flushPendingRetentionEvents();
  }
  return result;
}

export function analyticsEndpointConfigured() {
  return Boolean(ANALYTICS_ENDPOINT || SUPABASE_ANALYTICS_CONFIGURED);
}

/**
 * Send a small allow-listed event batch only when explicitly configured.
 * Unsent records stay in the IndexedDB-backed game save after failures/offline use.
 */
export async function flushPendingRetentionEvents() {
  if (!get(settings).cloudAnalyticsConsent || typeof fetch !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 0;
  if (!ANALYTICS_ENDPOINT && !SUPABASE_ANALYTICS_CONFIGURED) return 0;
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    await Promise.resolve();
    try {
      const state = get(gameState);
      const retention = normalizeRetentionState(state.retention);
      const pending = retention.events.filter((event) => !event.sentAt).slice(0, 25);
      if (!pending.length) return 0;

      let delivered = false;
      if (ANALYTICS_ENDPOINT) {
        const response = await fetch(ANALYTICS_ENDPOINT, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            schema: 'castaway-retention-v1',
            anonymousId: retention.anonymousId,
            events: pending.map(({ id, name, at, sessionId, properties }) => ({ id, name, at, sessionId, properties }))
          }),
          keepalive: true
        });
        delivered = response.ok;
      } else if (SUPABASE_ANALYTICS_CONFIGURED) {
        const cloud = await import('../db/cloudSync.js');
        if (await cloud.isCloudAccountConnected()) {
          await cloud.submitCloudAnalytics(pending);
          delivered = true;
        }
      }
      if (!delivered) return 0;

      const sentIds = new Set(pending.map((event) => event.id));
      const sentAt = Date.now();
      gameState.update((current) => {
        const latest = normalizeRetentionState(current.retention);
        return {
          ...current,
          retention: {
            ...latest,
            events: latest.events.map((event) => sentIds.has(event.id) ? { ...event, sentAt } : event)
          }
        };
      });
      return pending.length;
    } catch {
      return 0;
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
}
