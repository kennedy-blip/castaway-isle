<script>
  import DrawerShell from './DrawerShell.svelte';
  import MapView from './MapView.svelte';
  import { gameState, gameController } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { LANDMARKS } from '#engines/landmarks.js';
  import { getEndingLayers, LANDMARK_MYSTERY_REVEALS } from '#engines/mystery.js';
  import MysteryPanel from './MysteryPanel.svelte';
  import ProgressPanel from './ProgressPanel.svelte';
  import { encodeIslandSeed, decodeIslandSeed } from '#engines/shareCodes.js';
  import { downloadSave, printSurvivalLog, importSaveFile } from '#db/exporter.js';
  import { onDestroy } from 'svelte';
  export let initialTab = 'map';
  let code = encodeIslandSeed('isle-41');
  let shareInput = '';
  let notice = '';
  let importInput;
  let activeTab = initialTab;
  let previousScreenshots = null;
  let screenshotUrls = [];
  $: if ($gameState.journal.screenshots !== previousScreenshots) {
    screenshotUrls.forEach((url) => URL.revokeObjectURL(url));
    previousScreenshots = $gameState.journal.screenshots;
    screenshotUrls = previousScreenshots.map((shot) => URL.createObjectURL(shot.blob));
  }
  onDestroy(() => screenshotUrls.forEach((url) => URL.revokeObjectURL(url)));
  $: discoveredCount = $gameState.discovered.length;
  $: checklist = LANDMARKS.map((landmark) => ({
    ...landmark,
    found: $gameState.discovered.includes(landmark.id),
    mystery: LANDMARK_MYSTERY_REVEALS.find((reveal) => reveal.landmarkId === landmark.id)
  }));
  $: mysteryClueCount = $gameState.journal?.clueIds?.length || 0;
  $: achievementCount = $gameState.retention?.achievementUnlocks?.length || 0;
  $: endingArchive = getEndingLayers(null, $gameState.journal);
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function saveNote(event) { gameState.update((state) => ({ ...state, journal: { ...state.journal, notes: event.currentTarget.value } })); }
  async function copyCode() {
    try { await navigator.clipboard.writeText(code); notice = 'Share code copied to clipboard.'; }
    catch { notice = 'Clipboard permission is unavailable; select and copy the code manually.'; }
  }
  async function importCode() {
    try { const result = decodeIslandSeed(shareInput); notice = `Valid share code · seed ${result.seed} · ${result.assist} preset.`; }
    catch (error) { notice = error.message; }
  }
  async function exportJson() { const file = await downloadSave(); notice = `${file.file} exported (${Math.round(file.bytes / 1024)} KB).`; }
  async function importFile(event) {
    // currentTarget is only available during the synchronous event dispatch.
    // Keep the input reference before awaiting the save import.
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try { await importSaveFile(file); notice = 'Save imported. The current island state was restored.'; }
    catch (error) { notice = error.message; }
    finally { input.value = ''; }
  }
  function share() { code = encodeIslandSeed('isle-41', { assist: $gameState.preset }); copyCode(); }
  function sendSignal() { $gameController?.signal?.(); }
  function sendMirror() { $gameController?.signalMirror?.(); }
  function keepExploring() { gameState.patch({ ending: null }); close(); }
</script>

<DrawerShell title="Journal & island map" eyebrow="DAY {$gameState.day} · {discoveredCount}/8 LANDMARKS" icon="▤" subtitle="A living record of what you found, built, and survived." onClose={close} wide>
  <div class="journal-tabs">
    <button class:active={activeTab==='map'} on:click={() => activeTab='map'}>Map</button>
    <button class:active={activeTab==='goals'} on:click={() => activeTab='goals'}>Goals</button>
    <button class:active={activeTab==='progress'} on:click={() => activeTab='progress'}>Progress <span class="mystery-tab-count">{achievementCount}</span></button>
    <button class:active={activeTab==='timeline'} on:click={() => activeTab='timeline'}>Timeline</button>
    <button class:active={activeTab==='mystery'} on:click={() => activeTab='mystery'}>Mystery <span class="mystery-tab-count">{mysteryClueCount}</span></button>
    <button class:active={activeTab==='signals'} on:click={() => activeTab='signals'}>Rescue</button>
    <button class:active={activeTab==='save'} on:click={() => activeTab='save'}>Save</button>
  </div>

  {#if activeTab === 'map'}
    <div class="map-layout"><div class="map-column"><MapView /><div class="map-legend"><span><i class="you-dot"></i>You</span><span><i class="known-dot"></i>Discovered</span><span><i class="fog-dot"></i>Unexplored</span></div><small class="map-caption">Fog clears as you travel. The pale ring marks the current map radius.</small></div><div class="landmark-column"><div class="section-head"><div><small class="eyebrow">ISLAND LANDMARKS</small><h3>{discoveredCount} of 8 discovered</h3></div><span class="progress-ring">{Math.round(discoveredCount/8*100)}%</span></div><div class="landmark-list">{#each checklist as item}<div class:found={item.found} class="landmark-row"><span class="landmark-icon">{item.found ? item.icon : '· · ·'}</span><div><b>{item.found ? item.name : 'Undiscovered landmark'}</b><small>{item.found ? item.note : 'Explore to reveal location and field notes.'}</small>{#if item.found && item.mystery}<small class="mystery-reveal-line">{item.mystery.reveal}</small>{/if}</div><span class="found-state">{item.found ? 'FOUND' : 'HIDDEN'}</span></div>{/each}</div></div></div>
  {:else if activeTab === 'goals'}
    <div class="goal-cards"><article class:done={$gameState.goals.firstNight}><span>01</span><div><b>Survive the first night</b><small>Make a fire, find water, and build a lean-to before the dark.</small></div><strong>{$gameState.goals.firstNight?'COMPLETE':'IN PROGRESS'}</strong></article><article class:done={discoveredCount===8}><span>02</span><div><b>Explore the island</b><small>Discover all eight landmarks and log their field notes.</small></div><strong>{discoveredCount}/8</strong></article><article class:done={$gameState.ending==='signal'}><span>03</span><div><b>Escape · rescue signal</b><small>Make a visible signal, then wait for a scheduled ship or aircraft.</small></div><strong>{$gameState.ending==='signal'?'RESCUED':'OPTIONAL'}</strong></article><article class:done={$gameState.ending==='voyage'}><span>04</span><div><b>Escape · harbor lights</b><small>Rig a seaworthy raft and cross 5.5 km of open water.</small></div><strong>{$gameState.ending==='voyage'?'LANDED':'OPTIONAL'}</strong></article></div>
    <label class="field-label" for="journal-note">FIELD NOTES · DAY {$gameState.day}</label><textarea id="journal-note" class="journal-notes" value={$gameState.journal.notes} on:input={saveNote} placeholder="Write a note to your future self…"></textarea>
  {:else if activeTab === 'progress'}
    <ProgressPanel />
  {:else if activeTab === 'timeline'}
    <div class="timeline-head"><div><small class="eyebrow">DAY-BY-DAY LOG</small><h3>{$gameState.journal.entries.length} recorded events</h3></div><span>{$gameState.journal.screenshots.length} auto screenshots</span></div>
    <div class="timeline-list">{#if !$gameState.journal.entries.length}<div class="empty-state">No events yet. Discover a landmark, gather a resource, or light a fire to begin the log.</div>{/if}{#each [...$gameState.journal.entries].reverse() as item}<article class="timeline-entry"><i class="timeline-dot"></i><div><small>DAY {item.day} · {item.type}</small><p>{item.text}</p></div></article>{/each}</div>
    {#if $gameState.journal.screenshots.length}<div class="screenshot-strip">{#each $gameState.journal.screenshots as shot}<div><img src={screenshotUrls[$gameState.journal.screenshots.indexOf(shot)]} alt={`Screenshot at ${shot.landmark}`} /><small>{shot.landmark} · Day {shot.day}</small></div>{/each}</div>{/if}
  {:else if activeTab === 'mystery'}
    <MysteryPanel screenshots={$gameState.journal.screenshots} {screenshotUrls} />
  {:else if activeTab === 'signals'}
    <section class="signal-banner"><span>⚑</span><div><small class="eyebrow">DISTRESS SIGNAL · LOCAL SIMULATION</small><b>Make yourself visible to a passing search</b><p>Ship and aircraft schedules are seed-driven. Weather and signal visibility change detection odds; no percentage is shown in the field HUD.</p></div></section>
    <div class="signal-requirements"><div><span>♨</span><b>Signal fire</b><small>{$gameState.fire.lit ? `${$gameState.fire.greenFuelKg.toFixed(1)} kg green fuel · ${$gameState.fire.smoke>0.35?'smoke visible':'add green fuel'}` : 'Light 3 fires or add green fuel'}</small></div><div><span>⌁</span><b>SOS stones</b><small>Place broad letters above the beach sand line.</small></div><div><span>◉</span><b>Signal mirror</b><small>{$gameState.inventory.signalMirror ? 'Mirror ready for a sun glint' : 'Craft a shell-polished mirror'}</small></div></div>
    <div class="signal-actions"><button class="primary-button" on:click={sendSignal}>Raise signal / check horizon</button><button class="soft-button" disabled={!$gameState.inventory.signalMirror} on:click={sendMirror}>Aim signal mirror</button><button class="quiet-button" on:click={() => $gameController?.sendMorse?.()}>Send device SOS</button></div>
    <small class="sim-label">Web SOS is a labelled screen-flash + vibration fallback. Native torch Morse is available only in the Android build.</small>
    {#if $gameState.ending}<div class="ending-card"><small class="eyebrow">ENDING UNLOCKED</small><h3>{$gameState.ending === 'signal' ? 'A ship answered the signal.' : 'Harbor lights ahead.'}</h3><p>Keep exploring is always available. Your survival world remains saved.</p><button class="primary-button" on:click={keepExploring}>Keep Exploring</button></div>
    {:else if $gameState.journal.lastEnding}<div class="ending-card"><small class="eyebrow">LAST ESCAPE · {$gameState.journal.lastEnding === 'signal' ? 'RESCUE SIGNAL' : 'RAFT VOYAGE'}</small><h3>{endingArchive[0]?.title}</h3><p>{endingArchive[0]?.text}</p>{#if endingArchive.length > 1}<div class="ending-memory-layers">{#each endingArchive.slice(1) as layer}<article><b>{layer.title}</b><small>{layer.text}</small></article>{/each}</div>{:else}<small class="ending-memory-note">Check a batch of three conclusions in Mystery to revisit the evidence behind this escape.</small>{/if}</div>{/if}
  {:else}
    <div class="save-grid"><button class="save-card" on:click={exportJson}><span>⇩</span><b>Export island save</b><small>JSON · includes journal screenshots</small></button><button class="save-card" on:click={() => printSurvivalLog()}><span>▤</span><b>Print survival log</b><small>Printable multi-page field record</small></button><button class="save-card" on:click={() => importInput?.click()}><span>↥</span><b>Import save file</b><small>Restore a Castaway Isle JSON save</small></button><input bind:this={importInput} class="visually-hidden" type="file" accept="application/json,.json" on:change={importFile} /></div>
    <div class="divider"></div><div class="section-head"><div><small class="eyebrow">SHARE THIS ISLAND</small><h3>Seed code · ISLAND://v1</h3></div><button class="quiet-button" on:click={share}>New code</button></div><div class="share-row"><input class="share-code" bind:value={code} readonly aria-label="Island share code" /><button class="primary-button" on:click={copyCode}>Copy</button></div><div class="share-row"><input class="share-code" bind:value={shareInput} placeholder="Paste an ISLAND://v1 code" /><button class="soft-button" on:click={importCode}>Validate</button></div>
  {/if}
  {#if notice}<div class="journal-notice">{notice}<button on:click={() => notice=''}>×</button></div>{/if}
</DrawerShell>

<style>
  .journal-tabs{display:flex;gap:5px;padding:4px;border-radius:13px;background:rgba(255,255,255,.035);border:1px solid var(--border);margin-bottom:13px;overflow:auto}.journal-tabs button{flex:1;min-width:max-content;padding:7px 9px;border:0;border-radius:9px;background:transparent;color:var(--muted);font-size:8px;cursor:pointer}.journal-tabs button.active{color:var(--accent);background:rgba(108,205,165,.13)}.mystery-tab-count{display:inline-grid;place-items:center;min-width:13px;height:13px;margin-left:3px;padding:0 3px;border-radius:8px;background:rgba(114,211,169,.13);color:var(--accent);font-family:'DM Mono',monospace;font-size:6px}.map-layout{display:grid;grid-template-columns:1fr 1fr;gap:13px}.map-column{min-width:0}.map-legend{display:flex;justify-content:space-between;gap:7px;margin-top:8px}.map-legend span{font-size:7px;color:var(--muted)}.map-legend i{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:4px}.you-dot{background:#f7e3ae}.known-dot{background:#aaf0cf}.fog-dot{background:#394b4c}.map-caption{display:block;margin-top:8px;font-size:7px;line-height:1.45;color:var(--muted)}.section-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.section-head h3{font-size:11px;margin:4px 0 0}.progress-ring{width:33px;height:33px;border:2px solid rgba(132,225,187,.48);border-radius:50%;display:grid;place-items:center;color:var(--accent);font-family:'DM Mono',monospace;font-size:7px}.landmark-list{display:flex;flex-direction:column;gap:5px;margin-top:10px;max-height:360px;overflow:auto}.landmark-row{display:flex;align-items:center;gap:7px;padding:8px;border-radius:11px;border:1px solid var(--border);background:rgba(255,255,255,.02)}.landmark-row.found{background:rgba(108,202,158,.06);border-color:rgba(125,220,175,.18)}.landmark-icon{width:22px;text-align:center;color:var(--muted);font-size:13px}.found .landmark-icon{color:var(--accent)}.landmark-row>div{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}.landmark-row b{font-size:7px}.landmark-row small{font-size:6px;line-height:1.4;color:var(--muted)}.landmark-row .mystery-reveal-line{color:#b6d9c6;font-style:italic}.found-state{font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.1em;color:var(--muted)}.found .found-state{color:var(--accent)}.goal-cards{display:flex;flex-direction:column;gap:7px}.goal-cards article{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:13px;background:rgba(255,255,255,.025)}.goal-cards article>span{font-family:var(--font-display);font-size:15px;color:rgba(255,255,255,.24)}.goal-cards article div{display:flex;flex-direction:column;gap:4px;flex:1}.goal-cards b{font-size:9px}.goal-cards small{font-size:7px;line-height:1.4;color:var(--muted)}.goal-cards strong{font-family:'DM Mono',monospace;font-size:6px;color:var(--muted)}.goal-cards article.done{background:rgba(105,202,159,.07);border-color:rgba(132,224,183,.27)}.goal-cards article.done strong,.goal-cards article.done>span{color:var(--accent)}.field-label{display:block;margin:15px 0 7px;font-family:'DM Mono',monospace;font-size:7px;letter-spacing:.14em;color:var(--muted)}.journal-notes{width:100%;min-height:92px;border-radius:11px;border:1px solid var(--border);padding:10px;background:rgba(255,255,255,.04);color:var(--ink);font-size:8px;resize:vertical}.timeline-head{display:flex;justify-content:space-between;align-items:center}.timeline-head h3{font-size:11px;margin:4px 0}.timeline-head>span{font-size:7px;color:var(--muted)}.timeline-list{margin:15px 0 0 8px;border-left:1px solid rgba(135,220,185,.25);padding-left:15px;display:flex;flex-direction:column;gap:13px}.timeline-entry{position:relative}.timeline-dot{position:absolute;width:7px;height:7px;left:-19px;top:2px;border:1px solid var(--accent);border-radius:50%;background:#1b3938}.timeline-entry small{font-family:'DM Mono',monospace;font-size:6px;color:var(--accent);text-transform:uppercase}.timeline-entry p{font-size:8px;line-height:1.5;margin:4px 0 0;color:var(--ink)}.empty-state{font-size:8px;color:var(--muted);line-height:1.6}.screenshot-strip{display:flex;gap:7px;margin-top:16px;overflow:auto}.screenshot-strip div{width:110px;flex:none}.screenshot-strip img{width:110px;height:70px;object-fit:cover;border-radius:8px;border:1px solid var(--border)}.screenshot-strip small{display:block;font-size:6px;color:var(--muted);margin-top:4px;text-transform:capitalize}.signal-banner{display:flex;gap:11px;padding:13px;border-radius:14px;background:linear-gradient(110deg,rgba(219,135,84,.14),rgba(74,159,142,.08));border:1px solid rgba(228,164,111,.18)}.signal-banner>span{font-size:23px;color:#e6b884}.signal-banner div{display:flex;flex-direction:column;gap:5px}.signal-banner b{font-size:10px}.signal-banner p{font-size:7px;line-height:1.55;color:var(--muted);margin:0}.signal-requirements{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 0}.signal-requirements div{display:flex;flex-direction:column;gap:5px;padding:10px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025)}.signal-requirements span{font-size:15px;color:var(--accent)}.signal-requirements b{font-size:8px}.signal-requirements small{font-size:6px;line-height:1.45;color:var(--muted)}.signal-actions{display:flex;gap:6px;flex-wrap:wrap}.signal-actions button{font-size:7px;padding:8px 10px}.sim-label{display:block;margin-top:9px;font-size:6px;color:var(--muted);line-height:1.5}.ending-card{margin-top:12px;padding:13px;border:1px solid rgba(140,226,185,.26);border-radius:13px;background:rgba(103,191,149,.1)}.ending-card h3{margin:5px 0;font-family:var(--font-display);font-size:14px}.ending-card p{font-size:7px;color:var(--muted)}.ending-memory-layers{display:flex;flex-direction:column;gap:6px;margin-top:8px}.ending-memory-layers article{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid rgba(136,218,176,.17);border-radius:8px;background:rgba(89,172,131,.05)}.ending-memory-layers b{font-size:7px;color:var(--accent)}.ending-memory-layers small,.ending-memory-note{font-size:6px;line-height:1.45;color:var(--muted)}.ending-memory-note{display:block;margin-top:7px}.save-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.save-card{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:100px;padding:12px;border-radius:13px;border:1px solid var(--border);background:rgba(255,255,255,.03);color:var(--ink);text-align:left;cursor:pointer}.save-card span{font-size:16px;color:var(--accent)}.save-card b{font-size:8px}.save-card small{font-size:6px;line-height:1.45;color:var(--muted)}.share-row{display:flex;gap:6px;margin-top:7px}.share-code{min-width:0;flex:1;padding:8px 9px;border-radius:9px;background:rgba(255,255,255,.04);border:1px solid var(--border);font-family:'DM Mono',monospace;font-size:7px;color:var(--ink)}.share-row button{font-size:7px;padding:7px 10px}.journal-notice{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:11px;padding:9px;border-radius:9px;background:rgba(103,201,160,.1);font-size:7px;color:var(--accent)}.journal-notice button{border:0;background:transparent;color:var(--muted);cursor:pointer}.visually-hidden{position:absolute;width:1px;height:1px;clip:rect(0,0,0,0);overflow:hidden}.signal-banner,.signal-requirements,.signal-actions,.sim-label,.ending-card,.save-grid,.share-row,.journal-notice{position:relative;z-index:1}.divider{height:1px;background:var(--border);margin:15px 0}
  @media(max-width:700px){.map-layout{grid-template-columns:1fr}.landmark-list{max-height:220px}.save-grid{grid-template-columns:1fr 1fr}.save-card{min-height:80px}.journal-tabs button{font-size:7px;padding:7px}}
</style>
