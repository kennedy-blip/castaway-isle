<script>
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import DrawerShell from './DrawerShell.svelte';
  import { uiState } from '#stores/ui';
  import { gameState } from '#stores/game';
  import { settings as playerSettings } from '#stores/settings';

  import { flushPendingRetentionEvents } from '#engines/retentionRuntime.js';
  import {
    cloudSyncState,
    fetchCloudLeaderboard,
    initCloudSync,
    loadCloudSnapshot,
    saveCloudSnapshot,
    signInWithCloudAccount,
    signOutCloudAccount,
    submitCloudScore,
    getCloudBackupTimestamp,
    deleteMyCloudData
  } from '#db/cloudSync.js';

  let busy = false;
  let notice = '';
  let leaderboard = [];
  let displayName = get(playerSettings).cloudDisplayName || '';
  let lastAnalyticsUser = '';
  let lastBackupUser = '';

  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function setPreference(name, event) {
    const checked = event.currentTarget.checked;
    playerSettings.update((value) => ({ ...value, [name]: checked }));
    if (name === 'cloudAnalyticsConsent' && checked) void flushPendingRetentionEvents();
  }
  function updateDisplayName(event) {
    displayName = event.currentTarget.value.slice(0, 24);
    playerSettings.update((value) => ({ ...value, cloudDisplayName: displayName }));
  }
  function formatTime(value) {
    if (!value) return 'Not backed up yet';
    const time = new Date(value);
    return Number.isNaN(time.getTime()) ? 'Not backed up yet' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(time);
  }
  async function run(action, successMessage) {
    if (busy) return;
    busy = true;
    notice = '';
    try {
      const result = await action();
      if (successMessage) notice = successMessage(result);
      return result;
    } catch (error) {
      notice = error?.message || 'That cloud action could not be completed.';
      return null;
    } finally { busy = false; }
  }
  async function connect() {
    await run(signInWithCloudAccount, () => 'Opening GitHub sign-in…');
  }
  async function disconnect() {
    await run(signOutCloudAccount, () => 'Cloud account disconnected. Local saves are unchanged.');
  }
  async function backup() {
    await run(async () => {
      playerSettings.update((value) => ({ ...value, cloudSyncEnabled: true }));
      const { createSavePayload } = await import('../db/exporter.js');
      return saveCloudSnapshot(await createSavePayload());
    }, (savedAt) => `Cloud backup complete · ${formatTime(savedAt)}`);
  }
  async function restore() {
    await run(async () => {
      const row = await loadCloudSnapshot();
      if (!row?.payload) throw new Error('No cloud backup exists for this account yet.');
      const confirmed = window.confirm('Replace this device’s current island with the cloud backup? This cannot be undone.');
      if (!confirmed) return null;
      const { importSavePayload } = await import('../db/exporter.js');
      const { saveCurrentState } = await import('../db/gameVault.js');
      importSavePayload(row.payload);
      playerSettings.update((value) => ({ ...value, cloudSyncEnabled: true }));
      await saveCurrentState();
      return row.updated_at;
    }, (updatedAt) => updatedAt ? `Cloud island restored · ${formatTime(updatedAt)}` : 'Restore cancelled.');
  }
  async function refreshScores() {
    await run(async () => {
      leaderboard = await fetchCloudLeaderboard(20);
      return leaderboard.length;
    }, (count) => `${count} public score${count === 1 ? '' : 's'} loaded.`);
  }
  async function submitScore() {
    await run(async () => {
      if (!get(playerSettings).cloudLeaderboardEnabled) throw new Error('Turn on score sharing first.');
      const current = get(gameState);
      const id = await submitCloudScore({
        days: current.day,
        landmarks: current.discovered?.length || 0,
        ending: current.ending || 'exploring',
        displayName
      });
      leaderboard = await fetchCloudLeaderboard(20);
      return id;
    }, () => 'Score submitted. Community scores are player-reported, not anti-cheat verified.');
  }
  async function deleteCloudData() {
    if (!window.confirm('Delete your Castaway cloud save, public scores, and uploaded milestone events? This keeps your local save and GitHub sign-in. Automatic cloud features will be turned off.')) return;
    await run(async () => {
      const deleted = await deleteMyCloudData();
      leaderboard = [];
      playerSettings.update((value) => ({ ...value, cloudSyncEnabled: false, cloudAnalyticsConsent: false, cloudLeaderboardEnabled: false }));
      return deleted;
    }, (deleted) => `${deleted} Castaway cloud row${deleted === 1 ? '' : 's'} deleted. Your local save and account remain.`);
  }

  function loadBackupTimestamp(userId) {
    void getCloudBackupTimestamp().then((updatedAt) => {
      if (get(cloudSyncState).user?.id !== userId) return;
      cloudSyncState.update((state) => ({ ...state, lastBackupAt: updatedAt, error: null }));
    }).catch(() => {});
  }

  onMount(() => {
    const stop = initCloudSync();
    void fetchCloudLeaderboard(20).then((scores) => { leaderboard = scores; }).catch(() => {});
    return stop;
  });

  $: if ($cloudSyncState.status === 'connected' && $cloudSyncState.user?.id && $cloudSyncState.user.id !== lastBackupUser) {
    lastBackupUser = $cloudSyncState.user.id;
    loadBackupTimestamp(lastBackupUser);
  }
  $: if ($cloudSyncState.status === 'connected' && $playerSettings.cloudAnalyticsConsent && $cloudSyncState.user?.id !== lastAnalyticsUser) {
    lastAnalyticsUser = $cloudSyncState.user?.id || '';
    void flushPendingRetentionEvents();
  }
  $: if ($cloudSyncState.status !== 'connected') { lastAnalyticsUser = ''; lastBackupUser = ''; }
</script>

<DrawerShell title="Cloud & community" eyebrow="OPTIONAL ACCOUNT FEATURES · TRACK 8" icon="☁" subtitle="Local play remains available offline. Cloud sync is opt-in and uses your signed-in account." onClose={close} wide>
  {#if !$cloudSyncState.configured}
    <section class="cloud-card unavailable" aria-labelledby="cloud-config-heading">
      <small class="eyebrow">CLOUD BACKUP</small>
      <h3 id="cloud-config-heading">Not configured for this build</h3>
      <p>Local saves continue to work. A deployment needs the public Supabase URL and publishable key before this panel can connect.</p>
    </section>
  {:else if $cloudSyncState.status !== 'connected'}
    <section class="cloud-card" aria-labelledby="cloud-account-heading">
      <small class="eyebrow">ACCOUNT · GITHUB OAUTH</small>
      <h3 id="cloud-account-heading">Connect a cloud account</h3>
      <p>Sign in only if you want cloud backups, public scores, or account-linked milestone analytics. No account is needed to play.</p>
      <button class="primary-button" disabled={busy} on:click={connect}>Continue with GitHub</button>
    </section>
  {:else}
    <section class="cloud-card" aria-labelledby="cloud-account-heading">
      <div class="cloud-heading"><div><small class="eyebrow">SIGNED-IN ACCOUNT</small><h3 id="cloud-account-heading">{ $cloudSyncState.user?.displayName || $cloudSyncState.user?.email || 'Connected' }</h3></div><button class="quiet-button" disabled={busy} on:click={disconnect}>Sign out</button></div>
      <p>Cloud access is scoped to this account. Your local save remains available if you disconnect.</p>
    </section>

    <section class="cloud-card" aria-labelledby="backup-heading">
      <small class="eyebrow">CLOUD SAVE · PRIVATE TO YOUR ACCOUNT</small>
      <h3 id="backup-heading">Back up your island</h3>
      <label class="toggle-row"><span><b>Automatic cloud backup</b><small>Upload the current save after local autosaves. Turning this off keeps the existing cloud copy.</small></span><input type="checkbox" checked={$playerSettings.cloudSyncEnabled} on:change={(event) => setPreference('cloudSyncEnabled', event)} /><i></i></label>
      <div class="button-row"><button class="primary-button" disabled={busy} on:click={backup}>Back up now</button><button class="quiet-button" disabled={busy} on:click={restore}>Restore cloud save</button></div>
      <small class="timestamp">Last cloud backup · {formatTime($cloudSyncState.lastBackupAt)}</small>
      <p class="privacy-note">Cloud restore replaces this device’s current island only after confirmation. Sign-out does not delete either save.</p>
    </section>

    <section class="cloud-card" aria-labelledby="leaderboard-heading">
      <small class="eyebrow">PUBLIC COMMUNITY SCORES</small>
      <h3 id="leaderboard-heading">Share a run</h3>
      <label class="toggle-row"><span><b>Enable score sharing</b><small>Scores show only your display name, days, landmarks, ending, and date.</small></span><input type="checkbox" checked={$playerSettings.cloudLeaderboardEnabled} on:change={(event) => setPreference('cloudLeaderboardEnabled', event)} /><i></i></label>
      <label class="name-field" for="cloud-display-name"><span>Display name</span><input id="cloud-display-name" maxlength="24" value={displayName} on:input={updateDisplayName} autocomplete="nickname" /></label>
      <div class="button-row"><button class="primary-button" disabled={busy} on:click={submitScore}>Submit current run</button><button class="quiet-button" disabled={busy} on:click={refreshScores}>Refresh scores</button></div>
      <p class="privacy-note">Player-reported scores are plausibility-checked and rate-limited, but are not independently verified. Do not use this board for prizes or competitive rankings.</p>
      <ol class="score-list" aria-label="Public Castaway Isle scores">
        {#each leaderboard as score, index (`${score.created_at}-${index}`)}
          <li><span class="rank">{index + 1}</span><span class="score-player"><b>{score.display_name}</b><small>{score.ending} · {new Date(score.created_at).toLocaleDateString()}</small></span><span class="score-value"><b>Day {score.days}</b><small>{score.landmarks}/8 landmarks</small></span></li>
        {:else}
          <li class="empty-score">No public scores yet. This device can still play offline.</li>
        {/each}
      </ol>
    </section>

    <section class="cloud-card" aria-labelledby="analytics-heading">
      <small class="eyebrow">ANALYTICS · U47</small>
      <h3 id="analytics-heading">Share opt-in milestone analytics</h3>
      <label class="toggle-row"><span><b>Allow account-linked milestones</b><small>Optional; records first gather/craft/fire, landmarks, clues, and session milestones. Your internal account ID is used for ownership; email, precise location, and inventory are not sent.</small></span><input type="checkbox" checked={$playerSettings.cloudAnalyticsConsent} on:change={(event) => setPreference('cloudAnalyticsConsent', event)} /><i></i></label>
      <p class="privacy-note">Events are saved locally first, uploaded only after you opt in and sign in, and can be disabled at any time. Unsent events stay on this device.</p>
    </section>

    <section class="cloud-card" aria-labelledby="delete-cloud-heading">
      <small class="eyebrow">DATA CONTROL</small>
      <h3 id="delete-cloud-heading">Delete Castaway cloud data</h3>
      <p>Delete this account’s private save, public scores, and uploaded milestones. This does not delete your GitHub or Supabase sign-in, and does not touch the local island save.</p>
      <button class="danger-button" disabled={busy} on:click={deleteCloudData}>Delete cloud data</button>
    </section>
  {/if}

  <p class="privacy-link"><a href="/privacy">Privacy details and data choices</a></p>
  {#if notice || $cloudSyncState.error}
    <p class="cloud-notice" role="status">{notice || $cloudSyncState.error}</p>
  {/if}
</DrawerShell>

<style>
  .cloud-card{margin:10px 0;padding:13px;border:1px solid var(--border);border-radius:14px;background:rgba(255,255,255,.025)}
  .cloud-card h3{margin:5px 0 7px;font-family:var(--font-display);font-size:13px}
  .cloud-card p{margin:7px 0;color:var(--muted);font-size:8px;line-height:1.55}
  .cloud-heading,.button-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .button-row{justify-content:flex-start;flex-wrap:wrap;margin:9px 0}
  .toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:9px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025);cursor:pointer}
  .toggle-row>span{display:flex;flex-direction:column;gap:3px;min-width:0}.toggle-row b{font-size:9px}.toggle-row small{font-size:7px;line-height:1.4;color:var(--muted)}
  .toggle-row input[type=checkbox]{appearance:none;flex:none;width:31px;height:18px;border-radius:12px;background:rgba(255,255,255,.16);position:relative;cursor:pointer}.toggle-row input[type=checkbox]:before{content:"";position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#c1ccc6;transition:.18s}.toggle-row input[type=checkbox]:checked{background:rgba(111,218,182,.5)}.toggle-row input[type=checkbox]:checked:before{left:15px;background:#a3efd0}
  .name-field{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:9px 0;font-size:8px}.name-field input{width:min(60%,240px);padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:#122426;color:var(--ink)}
  .timestamp,.privacy-note{display:block;color:var(--muted);font-size:7px;line-height:1.5}.score-list{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:5px}.score-list li{display:grid;grid-template-columns:24px 1fr auto;align-items:center;gap:8px;padding:8px;border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.018)}.score-list .rank{color:var(--accent);font:8px 'DM Mono',monospace}.score-player,.score-value{display:flex;flex-direction:column;gap:3px;min-width:0}.score-player b,.score-value b{font-size:8px}.score-player small,.score-value small{font-size:6px;color:var(--muted)}.score-value{text-align:right}.score-list .empty-score{display:block;color:var(--muted);font-size:8px}.cloud-notice{padding:9px 11px;border:1px solid var(--border);border-radius:10px;background:rgba(112,205,169,.06);font-size:8px;line-height:1.5;color:var(--ink)}
  .privacy-link{font-size:8px}.privacy-link a{color:#b9e8cd;text-underline-offset:3px}
  .danger-button{padding:8px 11px;border:1px solid rgba(255,156,138,.5);border-radius:9px;background:rgba(110,24,24,.36);color:#ffd0c7;font:inherit;font-size:8px;cursor:pointer}.danger-button:disabled{opacity:.55}.danger-button:focus-visible{outline:3px solid #fff;outline-offset:3px}
  :global(:root[data-high-contrast="true"]) .cloud-card,:global(:root[data-high-contrast="true"]) .score-list li{background:#000;border:2px solid #fff;color:#fff}
</style>
