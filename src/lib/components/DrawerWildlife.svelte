<script>
  import { onMount } from 'svelte';
  import DrawerShell from './DrawerShell.svelte';
  import { gameState } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { settings } from '#stores/settings';
  import { createFishingState, castLine, updateFishing } from '#engines/fishing.js';
  import { fishBiteChance } from '#engines/fishing.js';
  import { simulateEcology, ECOLOGY_SPECIES } from '#engines/ecologyMirror.js';
  let fishing = createFishingState(41);
  let reeling = false;
  let timer;
  let notice = 'Cast from the beach or a raft. Tension spikes if you reel against the fish.';
  $: populations = $gameState.ecology || { fish: 180, crab: 86, boar: 28, bird: 72, shark: 8, plants: .75, day: 1 };
  $: biteChance = Math.round(fishBiteChance({ hour: $gameState.clock, tide: $gameState.tide }) * 100);
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function togglePeaceful() { settings.update((value) => ({ ...value, peacefulWildlife: !value.peacefulWildlife })); }
  function cast() {
    if (!$gameState.inventory.fishingRod && !$gameState.inventory.spear && !$gameState.inventory.fishTrap) { notice = 'Craft a fishing rod, spear, or woven trap in Craft & Build first.'; return; }
    fishing = castLine(fishing, 18 + (fishing.seed % 19), { hour: $gameState.clock, tide: $gameState.tide });
    notice = `${fishing.species} line cast · ${biteChance}% bite chance · waiting…`;
    clearInterval(timer);
    timer = setInterval(() => {
      fishing = updateFishing(fishing, 0.15, { timeOfDay: $gameState.clock, tide: $gameState.tide, reeling });
      if (fishing.bite && !fishing.landed && !fishing.snapped) notice = `BITE · tension ${Math.round(fishing.tension * 100)}% · hold reel and ease off above 82%`;
      if (fishing.landed) {
        clearInterval(timer);
        gameState.update((state) => ({ ...state, inventory: { ...state.inventory, fish: (state.inventory.fish || 0) + 1 }, ecology: { ...state.ecology, fish: Math.max(0, (state.ecology.fish || 0) - 1) }, journal: { ...state.journal, entries: [...state.journal.entries, { day: state.day, text: `Caught a ${fishing.species}.`, type: 'fishing' }] } }));
        notice = `Landed a ${fishing.species}. It is raw; cook it above 70 °C for safe food.`;
      }
      if (fishing.snapped) { clearInterval(timer); notice = 'Line snapped under tension. Ease off the reel when the fish pulls.'; }
      if (fishing.noBite) { clearInterval(timer); notice = 'No bite this cast. Tide and dawn or dusk improve the next cast.'; }
    }, 150);
  }
  function startReel() { reeling = true; }
  function stopReel() { reeling = false; }
  onMount(() => () => clearInterval(timer));
  function forecast() { return simulateEcology(populations, 3); }
  $: tomorrow = forecast();
</script>

<DrawerShell title="Wildlife & foraging" eyebrow="ECOLOGY · DAY {$gameState.day}" icon="❋" subtitle="Populations regrow over time. Hunting pressure persists in the local ecosystem." onClose={close}>
  <section class="wildlife-hero"><div class="parrot">❋</div><div><small class="eyebrow">LIVING FOOD WEB</small><strong>Island populations</strong><small>JS ecology mirror · deterministic forecast</small></div><span class="offline-badge">OFFLINE READY</span></section>
  <div class="population-grid">
    {#each Object.keys(ECOLOGY_SPECIES) as species}
      <div class="population-card"><span>{species === 'fish' ? '⌁' : species === 'crab' ? '◈' : species === 'boar' ? '♧' : species === 'bird' ? '⌁' : '◉'}</span><div><small>{species}</small><b>{Math.round(populations[species] || ECOLOGY_SPECIES[species].population)}</b></div><i>{tomorrow[species] >= (populations[species] || ECOLOGY_SPECIES[species].population) ? '↗' : '↘'}</i></div>
    {/each}
  </div>
  <label class="toggle-row"><span><b>Peaceful Wildlife</b><small>Simulator preset · disable aggression, no population changes.</small></span><input type="checkbox" checked={$settings.peacefulWildlife} on:change={togglePeaceful} /><i></i></label>

  <div class="divider"></div>
  <div class="section-line"><div><small class="eyebrow">FISHING</small><h3>Drag, cast, and manage tension</h3></div><span class="chance">BITE ODDS · {biteChance}%</span></div>
  <div class="fishing-panel">
    <div class="fishing-water"><div class="line-wave"></div><div class="fish-silhouette">◜</div><div class="hook-dot">⌁</div></div>
    <div class="fishing-status"><span class:biting={fishing.bite} class="bite-light"></span><p>{notice}</p></div>
    {#if fishing.cast && !fishing.landed && !fishing.snapped}
      <div class="tension-meter"><div class:danger={fishing.tension>.82} style={`width:${Math.min(100,fishing.tension*100)}%`}></div></div>
    {/if}
    <div class="fishing-controls"><button class="primary-button" on:click={cast}>{fishing.cast ? 'Cast again' : 'Cast line'}</button><button class="reel-button" disabled={!fishing.bite} on:pointerdown={startReel} on:pointerup={stopReel} on:pointerleave={stopReel}>Hold to reel</button><span class="fish-count">{$gameState.inventory.fish || 0} raw fish</span></div>
  </div>
  <div class="safety-note"><b>Foraging safety</b><span>Unknown plants are not automatically edible. In Hardcore, raw meat carries parasite risk; cook food over 70 °C.</span></div>
  <div class="parrot-card"><span>🦜</span><div><b>Parrot companion</b><small>Fruit-taming and landmark guidance unlock when you discover a coconut grove.</small></div><span class="locked">NOT TAMED</span></div>
</DrawerShell>

<style>
  .wildlife-hero{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:15px;background:linear-gradient(100deg,rgba(118,184,112,.09),rgba(72,161,150,.08))}.parrot{width:37px;height:37px;border-radius:13px;background:rgba(105,193,130,.13);color:#b9e3a3;display:grid;place-items:center;font-size:20px}.wildlife-hero>div:nth-child(2){display:flex;flex-direction:column;gap:3px;flex:1}.wildlife-hero strong{font-size:10px}.wildlife-hero small:not(.eyebrow){font-size:7px;color:var(--muted)}.offline-badge,.chance{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.1em;padding:5px 6px;border-radius:7px;color:#9fe0ba;background:rgba(90,192,140,.12)}.population-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:11px 0}.population-card{display:flex;align-items:center;gap:8px;padding:8px;border-radius:10px;border:1px solid var(--border);background:rgba(255,255,255,.026)}.population-card>span{font-size:15px;color:#a7d8bb}.population-card>div{display:flex;flex-direction:column;gap:3px;flex:1}.population-card small{font-size:7px;color:var(--muted);text-transform:capitalize}.population-card b{font-size:10px}.population-card i{font-style:normal;color:var(--accent);font-size:11px}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:11px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;cursor:pointer}.toggle-row span{display:flex;flex-direction:column;gap:3px}.toggle-row b{font-size:9px}.toggle-row small{font-size:7px;color:var(--muted)}.toggle-row input{appearance:none;width:29px;height:16px;border-radius:12px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:.2s}.toggle-row input:before{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#b9c4bd;transition:.2s}.toggle-row input:checked{background:rgba(111,218,182,.45)}.toggle-row input:checked:before{left:15px;background:#a3efd0}.section-line{display:flex;justify-content:space-between;align-items:center;margin:15px 0 8px}.section-line h3{font-size:11px;margin:4px 0 0}.chance{color:#e4c58d;background:rgba(226,186,124,.1)}.fishing-panel{padding:11px;border:1px solid var(--border);border-radius:15px;background:rgba(255,255,255,.025)}.fishing-water{position:relative;height:73px;border-radius:11px;overflow:hidden;background:linear-gradient(180deg,#275d60,#102e35);border:1px solid rgba(135,211,198,.13)}.line-wave{position:absolute;inset:20% -20%;height:50%;background:repeating-radial-gradient(ellipse at 40% 120%,transparent 0 13px,rgba(126,220,200,.17) 14px 15px,transparent 16px 25px);transform:rotate(-7deg);animation:ripple 8s linear infinite}.fish-silhouette{position:absolute;left:56%;top:25px;color:#9bc8af;font-size:31px;transform:rotate(-30deg);opacity:.63}.hook-dot{position:absolute;left:74%;top:28px;color:#ffdc9b;font-size:14px;text-shadow:0 0 12px #f1b672}.fishing-status{display:flex;align-items:center;gap:7px;margin:8px 0}.bite-light{width:7px;height:7px;border-radius:50%;background:#a6b6ac;flex:none}.bite-light.biting{background:#ff936b;box-shadow:0 0 10px #ff835c;animation:pulse .6s infinite}.fishing-status p{font-size:7px;color:var(--muted);line-height:1.5;margin:0}.tension-meter{height:4px;background:rgba(255,255,255,.1);border-radius:6px;overflow:hidden;margin:7px 0}.tension-meter div{height:100%;background:#7ed7b0;transition:width .12s}.tension-meter div.danger{background:#ed795d}.fishing-controls{display:flex;align-items:center;gap:7px}.primary-button,.reel-button{font-size:7px;padding:8px 10px}.reel-button{border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.05);color:var(--ink);touch-action:none}.fish-count{margin-left:auto;font-size:7px;color:var(--muted)}.safety-note{display:flex;flex-direction:column;gap:4px;margin-top:11px;padding:10px;border-radius:11px;background:rgba(219,159,106,.07);border:1px solid rgba(219,159,106,.12);font-size:7px;line-height:1.5;color:var(--muted)}.safety-note b{color:#e7c393}.parrot-card{display:flex;align-items:center;gap:9px;padding:10px;margin-top:9px;border-radius:11px;border:1px solid var(--border);background:rgba(255,255,255,.02)}.parrot-card>span:first-child{font-size:17px}.parrot-card div{display:flex;flex-direction:column;gap:3px;flex:1}.parrot-card b{font-size:8px}.parrot-card small{font-size:7px;color:var(--muted);line-height:1.4}.locked{font-family:'DM Mono',monospace;font-size:5px;color:var(--muted)}@keyframes ripple{to{transform:translateX(-20px) rotate(-7deg)}}@keyframes pulse{50%{opacity:.45}}
</style>
