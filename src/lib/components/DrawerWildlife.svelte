<script>
  import { onMount } from 'svelte';
  import DrawerShell from './DrawerShell.svelte';
  import { gameState, gameController } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { settings } from '#stores/settings';
  import { createFishingState, castLine, updateFishing } from '#engines/fishing.js';
  import { fishBiteChance } from '#engines/fishing.js';
  import { simulateEcology, ECOLOGY_SPECIES } from '#engines/ecologyMirror.js';
  import { ISLAND_ENDEMICS } from '#engines/islandEcology.js';
  import { createCompanionChoice, setCompanionMode } from '#engines/companionAI.js';
  let fishing = createFishingState(41);
  let reeling = false;
  let timer;
  let notice = 'Cast from the beach or a raft. Tension spikes if you reel against the fish.';
  $: populations = $gameState.ecology || { fish: 180, crab: 86, boar: 28, bird: 72, shark: 8, plants: .75, day: 1 };
  $: biteChance = Math.round(fishBiteChance({ hour: $gameState.clock, tide: $gameState.tide }) * 100);
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function togglePeaceful() { settings.update((value) => ({ ...value, peacefulWildlife: !value.peacefulWildlife })); }
  function choosePet(species) {
    if (typeof $gameController?.setCompanion === 'function') {
      $gameController.setCompanion(species);
      return;
    }
    const companion = createCompanionChoice(species, $gameState.companion);
    if (companion) gameState.patch({ companion });
  }
  function setPetMode(mode) {
    if (typeof $gameController?.setCompanionMode === 'function') {
      $gameController.setCompanionMode(mode);
      return;
    }
    const companion = setCompanionMode($gameState.companion, mode);
    if (companion) gameState.patch({ companion });
  }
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
  <section class="wildlife-hero"><div class="wildlife-icon">❋</div><div><small class="eyebrow">LIVING FOOD WEB</small><strong>Island populations</strong><small>JS ecology mirror · deterministic forecast</small></div><span class="offline-badge">OFFLINE READY</span></section>
  <div class="population-grid">
    {#each Object.keys(ECOLOGY_SPECIES) as species}
      <div class="population-card"><span>{species === 'fish' ? '⌁' : species === 'crab' ? '◈' : species === 'boar' ? '♧' : species === 'bird' ? '⌁' : '◉'}</span><div><small>{species}</small><b>{Math.round(populations[species] || ECOLOGY_SPECIES[species].population)}</b></div><i>{tomorrow[species] >= (populations[species] || ECOLOGY_SPECIES[species].population) ? '↗' : '↘'}</i></div>
    {/each}
  </div>
  <section class="endemic-field-notes" aria-labelledby="endemic-heading">
    <div class="section-line"><div><small class="eyebrow">ISLAND ENDEMICS</small><h3 id="endemic-heading">Small ranges · specialist habitats</h3></div><span class="endemic-count">{ISLAND_ENDEMICS.length} authored taxa</span></div>
    <p>These fictional island-only species are tied to spring groves, salt spray, volcanic ledges, and the satellite islet. Their tiny ranges make intact habitat especially important.</p>
    <div class="endemic-list">
      {#each ISLAND_ENDEMICS as species}
        <article class="endemic-card"><span class="endemic-mark" aria-hidden="true">{species.category === 'Plant' ? '❋' : '◈'}</span><div><small>{species.category} · {species.rarity}</small><b>{species.name}</b><span>{species.count} known individuals · {species.habitat}</span></div><i>ENDEMIC</i></article>
      {/each}
    </div>
  </section>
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
  <section class="companion-panel" aria-labelledby="companion-heading">
    <div class="section-line"><div><small class="eyebrow">ISLAND COMPANION</small><h3 id="companion-heading">Choose a faithful travel partner</h3></div><span class="pet-status">{$gameState.companion ? $gameState.companion.mode.toUpperCase() : 'NOT CHOSEN'}</span></div>
    <p class="companion-copy">Pick one dog or cat. Your choice and follow/stay command are saved with this island.</p>
    <div class="companion-choices" role="group" aria-label="Choose a dog or cat companion">
      <button type="button" class:chosen={$gameState.companion?.species === 'dog'} class="companion-choice" aria-pressed={$gameState.companion?.species === 'dog'} on:click={() => choosePet('dog')}>
        <span class="pet-emoji" aria-hidden="true">🐕</span><span><b>Dog</b><small>Trail companion</small></span><span class="choice-check" aria-hidden="true">{$gameState.companion?.species === 'dog' ? '✓' : '+'}</span>
      </button>
      <button type="button" class:chosen={$gameState.companion?.species === 'cat'} class="companion-choice" aria-pressed={$gameState.companion?.species === 'cat'} on:click={() => choosePet('cat')}>
        <span class="pet-emoji" aria-hidden="true">🐈</span><span><b>Cat</b><small>Quiet trail friend</small></span><span class="choice-check" aria-hidden="true">{$gameState.companion?.species === 'cat' ? '✓' : '+'}</span>
      </button>
    </div>
    <div class="companion-command" role="group" aria-label="Companion movement command">
      <button type="button" class:active={$gameState.companion?.mode === 'follow'} disabled={!$gameState.companion} aria-pressed={$gameState.companion?.mode === 'follow'} on:click={() => setPetMode('follow')}>↗ Follow</button>
      <button type="button" class:active={$gameState.companion?.mode === 'stay'} disabled={!$gameState.companion} aria-pressed={$gameState.companion?.mode === 'stay'} on:click={() => setPetMode('stay')}>⌖ Stay</button>
    </div>
    <small class="companion-status">{$gameState.companion ? ($gameState.companion.mode === 'stay' ? 'Your companion will wait here until you call them to follow.' : 'Your companion keeps close on dry ground and waits safely at deep water.') : 'Choose a dog or cat to bring them into the world.'}</small>
  </section>
</DrawerShell>

<style>
  .wildlife-hero{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:15px;background:linear-gradient(100deg,rgba(118,184,112,.09),rgba(72,161,150,.08))}.wildlife-icon{width:37px;height:37px;border-radius:13px;background:rgba(105,193,130,.13);color:#b9e3a3;display:grid;place-items:center;font-size:20px}.wildlife-hero>div:nth-child(2){display:flex;flex-direction:column;gap:3px;flex:1}.wildlife-hero strong{font-size:10px}.wildlife-hero small:not(.eyebrow){font-size:7px;color:var(--muted)}.offline-badge,.chance{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.1em;padding:5px 6px;border-radius:7px;color:#9fe0ba;background:rgba(90,192,140,.12)}.population-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:11px 0}.population-card{display:flex;align-items:center;gap:8px;padding:8px;border-radius:10px;border:1px solid var(--border);background:rgba(255,255,255,.026)}.population-card>span{font-size:15px;color:#a7d8bb}.population-card>div{display:flex;flex-direction:column;gap:3px;flex:1}.population-card small{font-size:7px;color:var(--muted);text-transform:capitalize}.population-card b{font-size:10px}.population-card i{font-style:normal;color:var(--accent);font-size:11px}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:11px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;cursor:pointer}.toggle-row span{display:flex;flex-direction:column;gap:3px}.toggle-row b{font-size:9px}.toggle-row small{font-size:7px;color:var(--muted)}.toggle-row input{appearance:none;width:29px;height:16px;border-radius:12px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:.2s}.toggle-row input:before{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#b9c4bd;transition:.2s}.toggle-row input:checked{background:rgba(111,218,182,.45)}.toggle-row input:checked:before{left:15px;background:#a3efd0}.section-line{display:flex;justify-content:space-between;align-items:center;margin:15px 0 8px}.section-line h3{font-size:11px;margin:4px 0 0}.chance{color:#e4c58d;background:rgba(226,186,124,.1)}.fishing-panel{padding:11px;border:1px solid var(--border);border-radius:15px;background:rgba(255,255,255,.025)}.fishing-water{position:relative;height:73px;border-radius:11px;overflow:hidden;background:linear-gradient(180deg,#275d60,#102e35);border:1px solid rgba(135,211,198,.13)}.line-wave{position:absolute;inset:20% -20%;height:50%;background:repeating-radial-gradient(ellipse at 40% 120%,transparent 0 13px,rgba(126,220,200,.17) 14px 15px,transparent 16px 25px);transform:rotate(-7deg);animation:ripple 8s linear infinite}.fish-silhouette{position:absolute;left:56%;top:25px;color:#9bc8af;font-size:31px;transform:rotate(-30deg);opacity:.63}.hook-dot{position:absolute;left:74%;top:28px;color:#ffdc9b;font-size:14px;text-shadow:0 0 12px #f1b672}.fishing-status{display:flex;align-items:center;gap:7px;margin:8px 0}.bite-light{width:7px;height:7px;border-radius:50%;background:#a6b6ac;flex:none}.bite-light.biting{background:#ff936b;box-shadow:0 0 10px #ff835c;animation:pulse .6s infinite}.fishing-status p{font-size:7px;color:var(--muted);line-height:1.5;margin:0}.tension-meter{height:4px;background:rgba(255,255,255,.1);border-radius:6px;overflow:hidden;margin:7px 0}.tension-meter div{height:100%;background:#7ed7b0;transition:width .12s}.tension-meter div.danger{background:#ed795d}.fishing-controls{display:flex;align-items:center;gap:7px}.primary-button,.reel-button{font-size:7px;padding:8px 10px}.reel-button{border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.05);color:var(--ink);touch-action:none}.fish-count{margin-left:auto;font-size:7px;color:var(--muted)}.safety-note{display:flex;flex-direction:column;gap:4px;margin-top:11px;padding:10px;border-radius:11px;background:rgba(219,159,106,.07);border:1px solid rgba(219,159,106,.12);font-size:7px;line-height:1.5;color:var(--muted)}.safety-note b{color:#e7c393}.companion-panel{margin-top:12px;padding:11px;border:1px solid rgba(151,216,187,.16);border-radius:14px;background:linear-gradient(135deg,rgba(118,184,112,.055),rgba(72,161,150,.055))}.companion-panel .section-line{margin:0 0 6px}.pet-status{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.1em;color:#b6e6ca;padding:5px 7px;border-radius:7px;background:rgba(90,192,140,.1)}.companion-copy,.companion-status{display:block;margin:0 0 9px;color:var(--muted);font-size:7px;line-height:1.5}.companion-choices{display:grid;grid-template-columns:1fr 1fr;gap:7px}.companion-choice{display:flex;align-items:center;gap:8px;min-width:0;padding:8px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025);color:var(--ink);text-align:left;cursor:pointer;transition:border-color .18s,background .18s,transform .18s}.companion-choice:hover{transform:translateY(-1px);border-color:rgba(148,224,185,.35)}.companion-choice.chosen{border-color:rgba(142,226,182,.55);background:rgba(114,204,159,.12)}.pet-emoji{display:grid;place-items:center;width:31px;height:31px;flex:none;border-radius:9px;background:rgba(255,255,255,.055);font-size:19px}.companion-choice>span:nth-child(2){display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}.companion-choice b{font-size:8px}.companion-choice small{font-size:6px;color:var(--muted)}.choice-check{color:#a9e8c5;font-size:11px}.companion-command{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.companion-command button{padding:7px;border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.035);color:var(--muted);font-size:7px;cursor:pointer}.companion-command button.active{border-color:rgba(142,226,182,.42);background:rgba(114,204,159,.12);color:#c4f0d5}.companion-command button:disabled{opacity:.4;cursor:not-allowed}.companion-status{margin:8px 0 0}.companion-choice:focus-visible,.companion-command button:focus-visible{outline:2px solid #a8e6c2;outline-offset:2px}@keyframes ripple{to{transform:translateX(-20px) rotate(-7deg)}}@keyframes pulse{50%{opacity:.45}}
  .endemic-field-notes{margin-top:13px;padding:11px;border:1px solid rgba(147,218,183,.18);border-radius:14px;background:linear-gradient(135deg,rgba(105,170,128,.07),rgba(66,139,147,.05))}.endemic-field-notes .section-line{margin:0 0 5px}.endemic-field-notes h3{font-size:10px;margin:4px 0 0}.endemic-field-notes>p{margin:0 0 8px;font-size:7px;line-height:1.5;color:var(--muted)}.endemic-count{font-family:'DM Mono',monospace;font-size:6px;color:#b9e8c9;letter-spacing:.08em}.endemic-list{display:grid;gap:5px}.endemic-card{display:flex;align-items:center;gap:7px;padding:7px 8px;border:1px solid rgba(255,255,255,.07);border-radius:9px;background:rgba(7,25,27,.28)}.endemic-mark{display:grid;place-items:center;width:24px;height:24px;flex:none;border-radius:8px;color:#bbe2c2;background:rgba(112,194,145,.11);font-size:13px}.endemic-card>div{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.endemic-card small{font-family:'DM Mono',monospace;font-size:5px;text-transform:uppercase;letter-spacing:.08em;color:#a8d0b3}.endemic-card b{font-size:7px}.endemic-card span:not(.endemic-mark){font-size:6px;color:var(--muted)}.endemic-card>i{font-style:normal;font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em;color:#8fceb0}
</style>
