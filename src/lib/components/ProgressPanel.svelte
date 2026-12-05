<script>
  import { gameState } from '#stores/game';
  import {
    ACHIEVEMENTS,
    FUNNEL_STEPS,
    getActivePlaySeconds,
    getCohortStatus,
    getNarrativePacing,
    getOnboardingSnapshot,
    normalizeRetentionState,
    ONBOARDING_MISSIONS
  } from '#engines/retention.js';
  import { analyticsEndpointConfigured } from '#engines/retentionRuntime.js';

  const endpointConfigured = analyticsEndpointConfigured();
  function formatDuration(seconds) {
    const totalMinutes = Math.max(0, Math.floor(seconds / 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
  }
  function formatTime(timestamp) {
    if (!timestamp) return '—';
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(timestamp);
  }

  $: retention = normalizeRetentionState($gameState.retention);
  $: onboarding = getOnboardingSnapshot($gameState);
  $: completedMissions = new Set(retention.missionCompletions.map((item) => item.id));
  $: unlockedAchievements = new Map(retention.achievementUnlocks.map((item) => [item.id, item]));
  $: activeSeconds = getActivePlaySeconds($gameState, Date.now());
  $: cohortStatus = getCohortStatus($gameState, Date.now());
  $: pacing = getNarrativePacing($gameState, Date.now());
  $: funnel = FUNNEL_STEPS.map((step) => ({ ...step, at: retention.funnel[step.timestamp] }));
  $: completedFunnelCount = funnel.filter((step) => step.at !== null).length;
  $: unsentEvents = retention.events.filter((event) => !event.sentAt).length;
</script>

<div class="progress-panel">
  <section class="overview-grid" aria-label="Play summary">
    <article><small>ACTIVE PLAY</small><strong>{formatDuration(activeSeconds)}</strong></article>
    <article><small>SESSIONS</small><strong>{retention.metrics.sessionCount}</strong></article>
    <article><small>FIELD NOTES</small><strong>{retention.fieldNotes.length}/{ONBOARDING_MISSIONS.length}</strong></article>
    <article><small>ACHIEVEMENTS</small><strong>{retention.achievementUnlocks.length}/{ACHIEVEMENTS.length}</strong></article>
  </section>

  <section class="progress-section">
    <header class="section-head"><div><small class="eyebrow">FIRST HOURS · {onboarding.completedCount}/{onboarding.totalCount}</small><h3>Onboarding missions</h3></div><span class="count-pill">{retention.fieldNotes.length} rewards</span></header>
    <p class="section-copy">Short, contextual steps; each reward is a permanent field-note keepsake, not a grind currency.</p>
    <div class="mission-list">
      {#each onboarding.missions as mission, index}
        <article class:done={mission.completed} class:current={onboarding.nextMission?.id === mission.id} class="mission-card">
          <span class="mission-number">{mission.completed ? '✓' : String(index + 1).padStart(2, '0')}</span>
          <div class="mission-copy">
            <div class="mission-title"><b>{mission.title}</b><small>{mission.completed ? 'COMPLETE' : mission.estimate.toUpperCase()}</small></div>
            <p>{mission.hint}</p>
            <small class="mission-reward">{mission.completed ? 'EARNED' : 'REWARD'} · {mission.reward.title} — {mission.reward.text}</small>
          </div>
        </article>
      {/each}
    </div>
  </section>

  <section class="progress-section pacing-card">
    <header class="section-head"><div><small class="eyebrow">DAY-3 PACING GUIDE</small><h3>{pacing.next?.title || 'Every story hook found'}</h3></div>{#if pacing.next}<span class="count-pill">{pacing.completedCount}/{pacing.totalCount} beats</span>{/if}</header>
    {#if pacing.next}
      <p>{pacing.next.hook}</p>
      <div class="pacing-meter" role="progressbar" aria-label="Active-play progress toward the suggested story beat" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(pacing.next.elapsedProgress * 100)}><i style={`--progress:${Math.round(pacing.next.elapsedProgress * 100)}%`}></i></div>
      <small class="pacing-target">Target: around day {pacing.next.targetDay} and {pacing.next.targetActiveMinutes} active minutes · {pacing.next.targetReached ? 'ready when you are' : `${pacing.activeMinutes}/${pacing.next.targetActiveMinutes} active minutes · day ${Math.min($gameState.day, pacing.next.targetDay)}/${pacing.next.targetDay}`}</small>
      <small class="pacing-note">Guidance only. Existing landmark and clue triggers stay available whenever discovered; there is no wait gate.</small>
    {:else}
      <p>The island’s major narrative hooks have all been encountered. Keep exploring, compare evidence, or choose an ending.</p>
    {/if}
  </section>

  <section class="progress-section">
    <header class="section-head"><div><small class="eyebrow">FIRST-TIME FUNNEL · {completedFunnelCount}/{funnel.length}</small><h3>From shore to first dawn</h3></div>{#if retention.funnel.completedAt}<span class="count-pill">COMPLETE</span>{/if}</header>
    <div class="funnel-list">
      {#each funnel as step, index}
        <article class:complete={step.at !== null}>
          <i>{step.at !== null ? '✓' : String(index + 1).padStart(2, '0')}</i>
          <b>{step.label}</b>
          <small>{formatTime(step.at)}</small>
        </article>
      {/each}
    </div>
    <div class="cohort-grid" aria-label="Retention cohort returns">
      {#each cohortStatus as cohort}
        <article class:returned={cohort.status === 'returned'}><b>{cohort.label}</b><small>{cohort.status === 'returned' ? 'RETURNED' : cohort.status === 'eligible' ? 'NO RETURN YET' : 'PENDING'}</small></article>
      {/each}
    </div>
    <small class="local-note">D1, D7, and D30 are measured from the first saved session at 24-hour intervals.</small>
  </section>

  <section class="progress-section">
    <header class="section-head"><div><small class="eyebrow">LAUNCH SET · {retention.achievementUnlocks.length}/{ACHIEVEMENTS.length}</small><h3>Achievements</h3></div></header>
    <div class="achievement-list">
      {#each ACHIEVEMENTS as achievement}
        {@const unlocked = unlockedAchievements.get(achievement.id)}
        <article class:unlocked={Boolean(unlocked)}>
          <span>{unlocked ? '✦' : achievement.secret ? '· · ·' : '○'}</span>
          <div><b>{unlocked || !achievement.secret ? achievement.title : 'Secret achievement'}</b><small>{unlocked || !achievement.secret ? achievement.description : 'A story waits for a curious survivor.'}</small></div>
          <small class="achievement-state">{unlocked ? formatTime(unlocked.completedAt) : 'LOCKED'}</small>
        </article>
      {/each}
    </div>
  </section>

  <section class="distribution-card">
    <header class="section-head"><div><small class="eyebrow">ENDING DISTRIBUTION · THIS SAVE</small><h3>Ways off the island</h3></div></header>
    <div class="ending-stats"><span><b>Signal</b><strong>{retention.metrics.endingCounts.signal}</strong></span><span><b>Voyage</b><strong>{retention.metrics.endingCounts.voyage}</strong></span><span><b>Hardcore death</b><strong>{retention.metrics.endingCounts.death}</strong></span></div>
    <small class="local-note">Counts are local to this island save. Both escape paths remain replayable after continuing to explore.</small>
  </section>

  <section class="analytics-note">
    <span>{endpointConfigured ? '↗' : '⌂'}</span>
    <p><b>{endpointConfigured ? 'Opt-in milestone delivery is available' : 'Offline-first analytics'}</b><small>{endpointConfigured ? 'No events leave this device unless you opt in in Cloud settings; sent batches contain allow-listed milestones only.' : 'Sessions and milestone events stay in this IndexedDB save until an analytics receiver is configured and you opt in.'}</small><small>{retention.events.length} local events · {unsentEvents} awaiting delivery</small></p>
  </section>
</div>

<style>
  .progress-panel{display:flex;flex-direction:column;gap:13px}.overview-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.overview-grid article{display:flex;min-width:0;flex-direction:column;gap:5px;padding:9px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025)}.overview-grid small,.eyebrow{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.12em;color:var(--muted)}.overview-grid strong{font-size:11px;color:var(--accent)}.progress-section,.distribution-card{padding:12px;border:1px solid var(--border);border-radius:14px;background:rgba(255,255,255,.025)}.section-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.section-head h3{font-size:11px;margin:4px 0 0}.count-pill{border-radius:10px;padding:5px 7px;background:rgba(112,205,169,.1);font-family:'DM Mono',monospace;font-size:6px;color:var(--accent);white-space:nowrap}.section-copy{margin:7px 0 10px;color:var(--muted);font-size:7px;line-height:1.5}.mission-list{display:flex;flex-direction:column;gap:6px}.mission-card{display:flex;gap:9px;padding:9px;border:1px solid var(--border);border-radius:10px;background:rgba(255,255,255,.018)}.mission-card.current{border-color:rgba(143,225,187,.42);background:rgba(111,205,161,.055)}.mission-card.done{border-color:rgba(143,225,187,.25)}.mission-number{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:8px;background:rgba(255,255,255,.06);font-family:'DM Mono',monospace;font-size:8px;color:var(--muted)}.mission-card.done .mission-number{background:rgba(109,203,157,.13);color:var(--accent)}.mission-copy{flex:1;min-width:0}.mission-title{display:flex;justify-content:space-between;gap:8px;align-items:center}.mission-title b,.mission-copy p{font-size:8px}.mission-title small,.mission-reward{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em;color:var(--muted)}.mission-copy p{line-height:1.45;color:var(--muted);margin:5px 0}.mission-reward{display:block;color:#b9d9c8;line-height:1.5}.pacing-card{border-color:rgba(213,181,117,.2);background:linear-gradient(135deg,rgba(213,181,117,.055),rgba(111,205,161,.035))}.pacing-card>p{font-size:8px;line-height:1.55;color:var(--ink);margin:9px 0}.pacing-meter{height:4px;border-radius:5px;background:rgba(255,255,255,.08);overflow:hidden}.pacing-meter i{display:block;width:var(--progress);height:100%;background:linear-gradient(90deg,#d8b36f,#9ce0b9);border-radius:inherit}.pacing-target,.pacing-note{display:block;margin-top:7px;font-family:'DM Mono',monospace;font-size:6px;line-height:1.5;color:var(--muted)}.pacing-note{font-family:inherit;font-size:7px;color:#adc7b9}.funnel-list{display:flex;flex-direction:column;gap:4px;margin-top:10px}.funnel-list article{display:grid;grid-template-columns:22px 1fr auto;align-items:center;gap:8px;padding:6px 7px;border:1px solid rgba(255,255,255,.05);border-radius:8px}.funnel-list i{display:grid;place-items:center;width:17px;height:17px;border-radius:50%;background:rgba(255,255,255,.05);font-family:'DM Mono',monospace;font-size:6px;font-style:normal;color:var(--muted)}.funnel-list b{font-size:7px;color:var(--muted)}.funnel-list small{font-family:'DM Mono',monospace;font-size:5px;color:var(--muted)}.funnel-list article.complete{border-color:rgba(117,214,170,.16);background:rgba(110,205,164,.035)}.funnel-list article.complete i{color:var(--accent);background:rgba(110,205,164,.12)}.funnel-list article.complete b{color:var(--ink)}.cohort-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.cohort-grid article{display:flex;flex-direction:column;gap:4px;padding:8px;border-radius:9px;border:1px solid var(--border);background:rgba(255,255,255,.018)}.cohort-grid b{font-family:'DM Mono',monospace;font-size:8px;color:var(--ink)}.cohort-grid small{font-family:'DM Mono',monospace;font-size:5px;color:var(--muted)}.cohort-grid article.returned{border-color:rgba(117,214,170,.25);background:rgba(110,205,164,.06)}.cohort-grid article.returned b,.cohort-grid article.returned small{color:var(--accent)}.local-note{display:block;margin-top:8px;font-size:6px;line-height:1.45;color:var(--muted)}.achievement-list{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:9px}.achievement-list article{display:flex;align-items:center;gap:7px;min-width:0;padding:7px;border:1px solid rgba(255,255,255,.05);border-radius:9px;opacity:.62}.achievement-list article.unlocked{opacity:1;border-color:rgba(128,219,176,.2);background:rgba(110,205,164,.04)}.achievement-list article>span{color:var(--muted);font-size:12px}.achievement-list article.unlocked>span{color:var(--accent)}.achievement-list article>div{display:flex;min-width:0;flex:1;flex-direction:column;gap:3px}.achievement-list b{font-size:7px}.achievement-list article>div small{font-size:6px;line-height:1.3;color:var(--muted)}.achievement-state{flex:none;font-family:'DM Mono',monospace;font-size:5px;color:var(--muted);text-align:right}.ending-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}.ending-stats span{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:8px;border-radius:9px;background:rgba(255,255,255,.035)}.ending-stats b{font-size:7px;color:var(--muted)}.ending-stats strong{font-family:'DM Mono',monospace;font-size:9px;color:var(--accent)}.analytics-note{display:flex;align-items:flex-start;gap:9px;padding:11px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}.analytics-note>span{color:var(--accent);font-size:14px}.analytics-note p{display:flex;flex:1;flex-direction:column;gap:4px;margin:0}.analytics-note b{font-size:7px}.analytics-note small{font-size:6px;line-height:1.45;color:var(--muted)}
  @media(max-width:540px){.overview-grid{grid-template-columns:repeat(2,1fr)}.achievement-list{grid-template-columns:1fr}.achievement-state{max-width:52px;white-space:normal}}
</style>
