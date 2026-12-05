<script>
  import { createEventDispatcher } from 'svelte';
  import { gameState } from '#stores/game';
  import { getOnboardingSnapshot } from '#engines/retention.js';

  export let cinematic = false;
  const dispatch = createEventDispatcher();
  let expanded = true;
  $: snapshot = getOnboardingSnapshot($gameState);
  $: currentMission = snapshot.nextMission;
  $: currentStep = currentMission ? snapshot.missions.findIndex((mission) => mission.id === currentMission.id) + 1 : snapshot.totalCount;
  $: completionRatio = snapshot.totalCount ? snapshot.completedCount / snapshot.totalCount : 0;
</script>

{#if !cinematic && $gameState.gameReady && !$gameState.ending}
  <aside class:collapsed={!expanded} class="first-steps" aria-label="First hours field guide">
    <header>
      <div class="guide-heading"><small>FIRST HOURS · {snapshot.completedCount}/{snapshot.totalCount}</small><b>{currentMission ? currentMission.title : 'First steps complete'}</b></div>
      <button class="guide-toggle" aria-label={expanded ? 'Collapse field guide' : 'Expand field guide'} aria-expanded={expanded} aria-controls="first-steps-detail" on:click={() => expanded = !expanded}>{expanded ? '−' : '+'}</button>
    </header>
    {#if expanded}
      <div id="first-steps-detail">
        {#if currentMission}
          <div class="step-meter" role="progressbar" aria-label="Onboarding mission progress" aria-valuemin="0" aria-valuemax="6" aria-valuenow={snapshot.completedCount}><i style={`--progress:${Math.round(completionRatio * 100)}%`}></i></div>
          <small class="step-label">STEP {currentStep} OF {snapshot.totalCount} · {currentMission.estimate.toUpperCase()}</small>
          <p>{currentMission.hint}</p>
          <div class="reward-line"><span>✦</span><small>FIELD NOTE REWARD · {currentMission.reward.title}</small></div>
        {:else}
          <p>The shore, a first fire, and one night are behind you. Your next story is yours to choose.</p>
          <div class="reward-line"><span>✦</span><small>{snapshot.completedCount} FIELD NOTES EARNED</small></div>
        {/if}
        <div class="mission-dots" aria-label={`${snapshot.completedCount} of ${snapshot.totalCount} missions complete`}>
          {#each snapshot.missions as mission, index}
            <i class:done={mission.completed} class:next={currentMission?.id === mission.id} title={`Step ${index + 1}: ${mission.title}`}></i>
          {/each}
        </div>
        <button class="guide-link" on:click={() => dispatch('openProgress')}>Open Progress & achievements <span>→</span></button>
      </div>
    {/if}
  </aside>
{/if}

<style>
  .first-steps{position:absolute;z-index:14;top:126px;right:23px;width:min(242px,calc(100vw - 24px));padding:10px 11px;border:1px solid rgba(196,232,209,.19);border-radius:15px;background:rgba(7,23,25,.77);backdrop-filter:blur(16px);box-shadow:0 12px 32px rgba(0,0,0,.16);color:#eef2e7;pointer-events:auto}.first-steps header{display:flex;align-items:center;justify-content:space-between;gap:8px}.guide-heading{display:flex;min-width:0;flex-direction:column;gap:4px}.guide-heading small,.step-label{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.16em;color:#b4d5c3}.guide-heading b{overflow:hidden;font-size:8px;font-weight:600;text-overflow:ellipsis;white-space:nowrap}.guide-toggle{display:grid;place-items:center;flex:none;width:23px;height:23px;border:1px solid rgba(255,255,255,.12);border-radius:8px;background:rgba(255,255,255,.04);color:#d4e8dc;font-size:13px;cursor:pointer}.step-meter{height:3px;margin-top:10px;border-radius:4px;background:rgba(255,255,255,.09);overflow:hidden}.step-meter i{display:block;width:var(--progress);height:100%;border-radius:inherit;background:linear-gradient(90deg,#d8b676,#a6e3c3);transition:width .3s ease}.step-label{display:block;margin-top:7px;color:#d0b987}.first-steps p{font-family:Georgia,serif;font-size:9px;line-height:1.48;color:rgba(239,242,229,.82);margin:6px 0 8px}.reward-line{display:flex;align-items:center;gap:5px;padding:6px 7px;border:1px solid rgba(218,187,126,.14);border-radius:8px;background:rgba(209,171,102,.055)}.reward-line span{font-size:9px;color:#e6cb93}.reward-line small{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em;color:#d9c493}.mission-dots{display:flex;gap:4px;margin-top:8px}.mission-dots i{height:3px;flex:1;border-radius:4px;background:rgba(255,255,255,.13)}.mission-dots i.done{background:#8dd8ae}.mission-dots i.next{background:#d9b977}.guide-link{display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:7px;padding:5px 0 0;border:0;background:transparent;color:#a9ddc1;text-align:left;font-size:6px;cursor:pointer}.guide-link span{font-size:11px}.first-steps.collapsed{width:auto;max-width:calc(100vw - 24px);padding:7px 9px}.first-steps.collapsed .guide-heading small{font-size:5px}.first-steps.collapsed .guide-heading b{max-width:164px}.first-steps.collapsed .guide-toggle{width:21px;height:21px}
  @media(max-width:740px){.first-steps{top:116px;right:9px;width:min(224px,calc(100vw - 18px));padding:8px 9px}.first-steps p{font-size:8px;margin:5px 0 6px}.first-steps .guide-heading b{font-size:7px}.first-steps .reward-line{padding:5px 6px}}
  :global(:root[data-reduced-motion="true"]) .step-meter i{transition:none}
</style>
