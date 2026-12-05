import { createClient } from '@supabase/supabase-js';
import { writable } from 'svelte/store';

const viteEnv = import.meta.env || {};
const SUPABASE_URL = String(viteEnv.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
const SUPABASE_PUBLISHABLE_KEY = String(viteEnv.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
export const cloudSyncConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const cloudSyncState = writable({
  configured: cloudSyncConfigured,
  status: cloudSyncConfigured ? 'signed-out' : 'unconfigured',
  user: null,
  lastBackupAt: null,
  error: null
});

let client;

function getClient() {
  if (!cloudSyncConfigured || typeof window === 'undefined') return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        persistSession: true
      },
      global: { headers: { 'X-Client-Info': 'castaway-isle-web' } }
    });
  }
  return client;
}

function describeUser(user) {
  if (!user) return null;
  const metadata = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
  const name = String(metadata.user_name || metadata.preferred_username || metadata.name || '').trim();
  return { id: user.id, email: user.email || null, displayName: name.slice(0, 40) };
}

function setSession(session) {
  const user = describeUser(session?.user);
  cloudSyncState.update((state) => ({
    ...state,
    status: user ? 'connected' : (state.configured ? 'signed-out' : 'unconfigured'),
    user,
    lastBackupAt: user?.id === state.user?.id ? state.lastBackupAt : null,
    error: null
  }));
}

function fail(error) {
  const message = error?.message || 'Cloud request failed.';
  cloudSyncState.update((state) => ({ ...state, error: message }));
  throw new Error(message);
}

async function requireSession() {
  const supabase = getClient();
  if (!supabase) throw new Error('Cloud backup is not configured for this deployment.');
  const { data, error } = await supabase.auth.getSession();
  if (error) fail(error);
  if (!data.session?.user) throw new Error('Connect a cloud account before using cloud saves.');
  return { supabase, session: data.session };
}

export function initCloudSync() {
  const supabase = getClient();
  if (!supabase) {
    cloudSyncState.set({ configured: false, status: 'unconfigured', user: null, lastBackupAt: null, error: null });
    return () => {};
  }

  let mounted = true;
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    if (mounted) setSession(session);
  });
  void supabase.auth.getSession().then(({ data, error }) => {
    if (!mounted) return;
    if (error) {
      cloudSyncState.update((state) => ({ ...state, error: error.message }));
      return;
    }
    setSession(data.session);
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('cloud')) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.hash);
    }
  }).catch((error) => {
    if (mounted) cloudSyncState.update((state) => ({ ...state, error: error?.message || 'Cloud sign-in could not be restored.' }));
  });

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}

export async function signInWithCloudAccount() {
  const supabase = getClient();
  if (!supabase) throw new Error('Cloud backup is not configured for this deployment.');
  if (typeof window === 'undefined') throw new Error('Cloud sign-in is only available in a browser.');
  const redirectTo = `${window.location.origin}/?cloud=connected`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo, scopes: 'read:user user:email' }
  });
  if (error) fail(error);
}

export async function signOutCloudAccount() {
  const supabase = getClient();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) fail(error);
  setSession(null);
}

export async function saveCloudSnapshot(payload) {
  if (!payload || payload.format !== 'CASTAWAY-ISLE-SAVE' || !payload.game) {
    throw new Error('This save snapshot is incomplete.');
  }
  const encoded = JSON.stringify(payload);
  if (new TextEncoder().encode(encoded).byteLength > 1_500_000) {
    throw new Error('This cloud save is larger than the 1.5 MB safety limit.');
  }
  const { supabase } = await requireSession();
  const { error } = await supabase.from('castaway_cloud_saves').upsert({ payload }, { onConflict: 'user_id' });
  if (error) fail(error);
  cloudSyncState.update((state) => ({ ...state, lastBackupAt: Date.now(), error: null }));
  return Date.now();
}

export async function loadCloudSnapshot() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from('castaway_cloud_saves')
    .select('payload, updated_at')
    .maybeSingle();
  if (error) fail(error);
  return data || null;
}

export async function getCloudBackupTimestamp() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from('castaway_cloud_saves')
    .select('updated_at')
    .maybeSingle();
  if (error) fail(error);
  return data?.updated_at || null;
}

export async function fetchCloudLeaderboard(limit = 20) {
  const supabase = getClient();
  if (!supabase) return [];
  const boundedLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 20)));
  const { data, error } = await supabase
    .from('castaway_public_scores')
    .select('display_name, days, landmarks, ending, created_at')
    .order('days', { ascending: false })
    .order('landmarks', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(boundedLimit);
  if (error) fail(error);
  return Array.isArray(data) ? data : [];
}

export async function submitCloudScore({ days, landmarks, ending, displayName }) {
  const safeDays = Math.floor(Number(days));
  const safeLandmarks = Math.floor(Number(landmarks));
  const safeEnding = ['signal', 'voyage', 'death', 'exploring'].includes(ending) ? ending : 'exploring';
  const safeName = String(displayName || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 24) || 'Castaway';
  if (!Number.isInteger(safeDays) || safeDays < 1 || safeDays > 36500) throw new Error('Survival days are outside the allowed range.');
  if (!Number.isInteger(safeLandmarks) || safeLandmarks < 0 || safeLandmarks > 8) throw new Error('Landmark count is outside the allowed range.');
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc('castaway_submit_score', {
    p_days: safeDays,
    p_landmarks: safeLandmarks,
    p_ending: safeEnding,
    p_display_name: safeName
  });
  if (error) fail(error);
  return data;
}

export async function submitCloudAnalytics(events) {
  if (!Array.isArray(events) || events.length === 0) return 0;
  const safeEvents = events.slice(0, 25).map((event) => ({
    id: String(event.id || '').slice(0, 140),
    name: String(event.name || '').slice(0, 40),
    at: Math.floor(Number(event.at) || 0),
    sessionId: event.sessionId ? String(event.sessionId).slice(0, 100) : null
  })).filter((event) => event.id && event.name && event.at > 0);
  if (!safeEvents.length) return 0;
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc('castaway_log_events', { p_events: safeEvents });
  if (error) fail(error);
  return Number(data) || 0;
}

export async function deleteMyCloudData() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc('castaway_delete_my_cloud_data');
  if (error) fail(error);
  cloudSyncState.update((state) => ({ ...state, lastBackupAt: null, error: null }));
  return Number(data) || 0;
}

export async function isCloudAccountConnected() {
  try {
    const { session } = await requireSession();
    return Boolean(session?.user);
  } catch { return false; }
}
