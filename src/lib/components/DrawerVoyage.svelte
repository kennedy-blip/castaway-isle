<script>
  import DrawerShell from './DrawerShell.svelte';
  import { gameState, gameController } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { currentAt, magneticHeading } from '#engines/navigation.js';
  import { HARBOR_DOCKS } from '#engines/harborFerry.js';
  import { formatIslandTime } from '#engines/timeOfDay.js';
  import { onDestroy } from 'svelte';
  let rudderTimer;
  let trim = $gameState.raft.sailTrim;
  let rudder = 0;
  $: rowboat = $gameState.rowboat || { x: 4.2, z: 241, speed: 0, heading: 0, aboard: false, moored: true };
  $: ferry = $gameState.ferry || { status: 'docked', currentDockName: 'South Shoal Harbor', destinationName: 'Satellite-islet Landing', secondsToDeparture: 8, secondsToArrival: null, passengersAboard: 0, ferrymen: 2, playerAboard: false };
  $: harborDistance = HARBOR_DOCKS.map((dock) => ({ dock, distance: Math.hypot(dock.land.x - $gameState.player.x, dock.land.z - $gameState.player.z) })).sort((a, b) => a.distance - b.distance)[0];
  $: nearHarbor = harborDistance?.distance < 5.2;
  $: ferryReadyHere = nearHarbor && ferry.status === 'docked' && ferry.currentDockId === harborDistance?.dock.id;
  $: rowboatWithinReach = Math.hypot(rowboat.x - $gameState.player.x, rowboat.z - $gameState.player.z) < 10.2;
  $: ferryWaitSeconds = Math.ceil(ferryReadyHere ? ferry.secondsToDeparture || 0 : ferry.secondsToLocalDock ?? ferry.secondsToArrival ?? 0);
  $: ferryWaitLabel = `${Math.floor(ferryWaitSeconds / 60)}:${String(ferryWaitSeconds % 60).padStart(2, '0')}`;
  $: heading = magneticHeading($gameState.raft.heading || $gameState.player.heading || 0);
  $: waterCurrent = currentAt($gameState.player.x, $gameState.player.z, $gameState.clock);
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function setTrim(event) { trim = Number(event.currentTarget.value); $gameController?.setSailTrim?.(trim); }
  function steer(direction) { rudder = direction; $gameController?.setRudder?.(direction); }
  function stopSteering() { rudder = 0; $gameController?.setRudder?.(0); }
  function steerStep(direction) { steer(direction); clearTimeout(rudderTimer); rudderTimer = setTimeout(stopSteering, 420); }
  onDestroy(() => clearTimeout(rudderTimer));
</script>

<DrawerShell title="Raft & voyage" eyebrow="TIDE TABLE · {formatIslandTime($gameState.clock)}" icon="⛵" subtitle="A hull on the same six-wave ocean the renderer uses. Check the reef before you launch." onClose={close}>
  <section class="voyage-hero">
    <div class="raft-icon">⛵</div><div class="voyage-info"><small class="eyebrow">HARBOR LIGHTS</small><strong>5.5 km · bearing 180°</strong><small>Visible beyond the southern horizon at dawn.</small></div><span class="target-chip">WAYPOINT</span>
  </section>

  <section class="harbor-crossing" aria-label="South Shoal ferry crossing">
    <div class="harbor-heading"><span class="harbor-icon">↔</span><div><small class="eyebrow">TWO-STOP HARBOR SERVICE</small><b>{ferry.currentDockName} → {ferry.destinationName}</b><small>{ferryReadyHere ? `Departs in ${ferryWaitLabel}` : `Arrives in ${ferryWaitLabel}`} · {ferry.ferrymen} ferrymen · capacity two guests</small></div><span class:afloat={ferry.status === 'underway'} class="harbor-state">{ferry.status === 'underway' ? 'UNDERWAY' : 'DOCKED'}</span></div>
    <div class="harbor-actions">
      <button class="harbor-button" disabled={!ferryReadyHere && !ferry.playerAboard} on:click={() => ferry.playerAboard ? $gameController?.disembarkFerry?.() : $gameController?.boardFerry?.()}><span>{ferry.playerAboard ? '⚓' : '↗'}</span><b>{ferry.playerAboard ? 'Step off ferry' : ferryReadyHere ? `Ride to ${ferry.destinationName}` : nearHarbor ? 'Wait for the scheduled ferry' : 'Visit either harbor to board'}</b></button>
      {#if ferry.playerAboard}<small class="harbor-note">You are travelling to {ferry.destinationName}. The ferry will set you ashore automatically.</small>{:else if nearHarbor && !ferryReadyHere}<small class="harbor-note">{ferry.currentDockName === harborDistance?.dock.name ? 'The ferry is preparing to depart.' : `The ferry is away from ${harborDistance?.dock.name}; check the arrival countdown.`}</small>{:else}<small class="harbor-note">Approach a marked landing, then press E or use this button to board.</small>{/if}
    </div>
  </section>

  <section class="rowing-card" aria-label="Loaner rowboat">
    <div class="rowing-heading"><span class="rowboat-icon">⌁</span><div><small class="eyebrow">LOANER SHORE SKIFF</small><b>{rowboat.aboard ? 'You are rowing' : rowboat.moored ? 'Moored at the shoreline' : 'Drifting near shore'}</b><small>{rowboat.speed.toFixed(1)} m/s · heading {String(Math.round(rowboat.heading || 0)).padStart(3, '0')}°</small></div><span class="rowboat-state">{rowboat.aboard ? 'ABOARD' : 'AVAILABLE'}</span></div>
    <div class="rowing-actions"><button class="rowboat-button" disabled={!rowboat.aboard && !rowboatWithinReach} on:click={() => rowboat.aboard ? $gameController?.disembarkRowboat?.() : $gameController?.boardRowboat?.()}><span>{rowboat.aboard ? '⇧' : '⌁'}</span><b>{rowboat.aboard ? 'Step onto dry shore' : rowboatWithinReach ? 'Board the rowboat' : 'Walk to the rowboat'}</b></button><small>While aboard, hold W/S to row and A/D to steer. Press E near dry ground to land.</small></div>
  </section>

  <div class="raft-status-grid">
    <div><small>HULL</small><b>{Math.round($gameState.raft.hull)}%</b><div class="meter"><i style={`width:${$gameState.raft.hull}%`}></i></div></div>
    <div><small>SPEED</small><b>{$gameState.raft.speed.toFixed(1)} <i>m/s</i></b><div class="meter"><i style={`width:${Math.min(100,$gameState.raft.speed*16)}%`}></i></div></div>
    <div><small>HEADING</small><b>{String(Math.round(heading)).padStart(3,'0')}°</b><div class="meter"><i style={`width:${(heading%360)/3.6}%`}></i></div></div>
  </div>

  <div class="raft-readout"><span class="wind-arrow">↗</span><span><b>{$gameState.weather === 'clear' ? 'Trade breeze' : $gameState.weather}</b><small>Current {$gameState.player.x > 0 ? 'E' : 'W'} {$Math.abs(waterCurrent.x).toFixed(1)} m/s · tide {$gameState.tide > 0 ? 'flood' : 'ebb'}</small></span><span class:ready={$gameState.raft.seaworthy} class="readout-badge">{$gameState.raft.seaworthy ? 'RIGGED' : 'UNRIGGED'}</span></div>

  <div class="section-line"><div><small class="eyebrow">PREPARE THE HULL</small><h3>Build · launch · sail</h3></div></div>
  <div class="voyage-actions">
    <button class="voyage-action" disabled={$gameState.raft.built} on:click={() => $gameController?.build?.('raftFrame')}><span>▦</span><b>{$gameState.raft.built ? 'Raft frame built' : 'Build raft frame'}</b><small>{$gameState.inventory.raftFrameKit || 0} kit available</small></button>
    <button class="voyage-action" disabled={!$gameState.raft.built || $gameState.raft.launched} on:click={() => $gameController?.launchRaft?.()}><span>⌁</span><b>{$gameState.raft.launched ? 'Raft in the water' : 'Drag to the water'}</b><small>Launch at the beach below camp</small></button>
    <button class="voyage-action" disabled={!$gameState.raft.launched || $gameState.raft.seaworthy} on:click={() => $gameController?.rigRaft?.()}><span>◿</span><b>{$gameState.raft.seaworthy ? 'Sail and keel rigged' : 'Rig sail & keel'}</b><small>Sail kit: {$gameState.inventory.sailKit || 0} · keel: {$gameState.inventory.keelKit || 0}</small></button>
    <button class="voyage-action" disabled={!$gameState.raft.launched} on:click={() => $gameController?.boardRaft?.()}><span>↗</span><b>{$gameState.raft.aboard ? 'You are aboard' : 'Board raft'}</b><small>Use E nearby or board here</small></button>
  </div>

  <div class="sail-card">
    <div class="section-line"><div><small class="eyebrow">SAIL TRIM</small><h3>Apparent wind control</h3></div><span class="trim-value">{Math.round(trim * 100)}%</span></div>
    <input class="trim-slider" type="range" min="0" max="1" step="0.01" bind:value={trim} on:input={setTrim} disabled={!$gameState.raft.seaworthy} />
    <div class="trim-labels"><span>Close-hauled</span><span>Broad reach</span><span>Running</span></div>
    <div class="rudder-controls"><button on:pointerdown={() => steer(-1)} on:pointerup={stopSteering} on:pointerleave={stopSteering} on:click={() => steerStep(-0.35)}>↶ Port</button><small>hold to steer · A / D also steers</small><button on:pointerdown={() => steer(1)} on:pointerup={stopSteering} on:pointerleave={stopSteering} on:click={() => steerStep(0.35)}>Starboard ↷</button></div>
  </div>

  <div class="navigation-tools">
    <div class="section-line"><div><small class="eyebrow">OPEN-WATER NAVIGATION</small><h3>Three ways home</h3></div></div>
    <div class="nav-row"><span>✦</span><div><b>Star navigation</b><small>Southern-cross reference fix · a labelled local navigation simulation.</small></div><button on:click={() => $gameController?.starFix?.()}>Take fix</button></div>
    <div class="nav-row"><span>⌖</span><div><b>Dead reckoning</b><small>Speed × heading × time; drift error is shown in the Journal.</small></div><button on:click={() => $gameController?.plotCourse?.()}>Plot</button></div>
    <div class="nav-row"><span>⚑</span><div><b>Reef hazard</b><small>Shallow contact damages the hull when sailing fast.</small></div><span class="safe-tag">DEPTH {$gameState.raft.seaworthy ? 'SAMPLED' : 'UNKNOWN'}</span></div>
  </div>
  {#if $gameState.raft.aboard}<div class="active-voyage"><span class="pulse-dot"></span><b>VOYAGE ACTIVE</b><small>Travelled {$gameState.raft.distance.toFixed(0)} m · Harbor Lights {$Math.max(0,5500-$gameState.raft.distance).toFixed(0)} m ahead</small><button class="quiet-button" on:click={() => $gameController?.disembarkRaft?.()}>Disembark</button></div>{/if}
  <p class="section-copy">Waves use the same Gerstner surface in GLSL and JavaScript buoyancy. Current is tide-rate driven; storms raise wave energy and reduce visibility.</p>
</DrawerShell>

<style>
  .harbor-crossing,.rowing-card{margin-top:10px;padding:10px;border:1px solid rgba(143,211,190,.19);border-radius:14px;background:linear-gradient(125deg,rgba(62,126,125,.1),rgba(126,154,103,.055))}.harbor-heading,.rowing-heading{display:flex;align-items:center;gap:8px}.harbor-icon,.rowboat-icon{display:grid;place-items:center;width:30px;height:30px;flex:none;border-radius:10px;background:rgba(112,202,181,.13);color:#a6e4c9;font-size:18px}.harbor-heading>div,.rowing-heading>div{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}.harbor-heading b,.rowing-heading b{font-size:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.harbor-heading>div>small:last-child,.rowing-heading>div>small:last-child{font-size:6px;color:var(--muted)}.harbor-state,.rowboat-state{padding:4px 5px;border-radius:6px;background:rgba(221,174,118,.1);color:#e6c28f;font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em}.harbor-state.afloat{background:rgba(105,212,168,.12);color:#9de6c2}.harbor-actions,.rowing-actions{display:flex;align-items:center;gap:8px;margin-top:8px}.harbor-button,.rowboat-button{display:flex;align-items:center;gap:6px;min-height:31px;padding:6px 8px;border:1px solid rgba(146,217,190,.2);border-radius:9px;background:rgba(75,151,128,.11);color:var(--ink);cursor:pointer}.harbor-button:disabled,.rowboat-button:disabled{opacity:.53;cursor:not-allowed}.harbor-button span,.rowboat-button span{color:#a9e5cb;font-size:13px}.harbor-button b,.rowboat-button b{font-size:7px}.harbor-note,.rowing-actions>small{font-size:6px;line-height:1.45;color:var(--muted);flex:1}.voyage-hero{display:flex;align-items:center;gap:11px;padding:13px;border-radius:16px;background:linear-gradient(110deg,rgba(69,149,157,.14),rgba(202,157,110,.08));border:1px solid rgba(136,213,200,.17)}.raft-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:14px;color:#b4e9d7;background:rgba(112,202,181,.13);font-size:21px}.voyage-info{display:flex;flex-direction:column;gap:4px;flex:1}.voyage-info strong{font-family:var(--font-display);font-size:11px}.voyage-info small:not(.eyebrow){font-size:7px;color:var(--muted)}.target-chip,.readout-badge{padding:5px 6px;border-radius:7px;background:rgba(225,182,126,.12);color:#e1bf90;font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.1em}
  .raft-status-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 0}.raft-status-grid>div{padding:9px;border-radius:11px;border:1px solid var(--border);background:rgba(255,255,255,.025);display:flex;flex-direction:column;gap:5px}.raft-status-grid small{font-family:'DM Mono',monospace;font-size:6px;color:var(--muted);letter-spacing:.12em}.raft-status-grid b{font-size:10px}.raft-status-grid b i{font-size:6px;font-style:normal;color:var(--muted)}.meter{height:3px;background:rgba(255,255,255,.1);border-radius:4px;overflow:hidden}.meter i{display:block;height:100%;background:linear-gradient(90deg,#5abf9d,#f0c181);border-radius:4px}.raft-readout{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:11px;background:rgba(255,255,255,.035)}.wind-arrow{font-size:20px;color:#9ce2c7}.raft-readout>span:nth-child(2){display:flex;flex-direction:column;gap:3px;flex:1}.raft-readout b{font-size:8px}.raft-readout small{font-size:7px;color:var(--muted)}.readout-badge{background:rgba(210,142,101,.12);color:#e6ba8a}.readout-badge.ready{background:rgba(108,211,161,.13);color:#a6ebc5}.section-line{display:flex;justify-content:space-between;align-items:center;margin:16px 0 8px}.section-line h3{font-size:11px;margin:4px 0 0}.voyage-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px}.voyage-action{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:10px;border-radius:12px;border:1px solid var(--border);background:rgba(255,255,255,.035);color:var(--ink);text-align:left;cursor:pointer}.voyage-action:disabled{opacity:.42;cursor:not-allowed}.voyage-action span{font-size:16px;color:var(--accent)}.voyage-action b{font-size:8px}.voyage-action small{font-size:6px;color:var(--muted)}.sail-card{margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:15px;background:rgba(255,255,255,.025)}.trim-value{font-family:'DM Mono',monospace;font-size:8px;color:var(--accent)}.trim-slider{width:100%;accent-color:#70d7b0;margin:15px 0 4px}.trim-labels{display:flex;justify-content:space-between;font-size:6px;color:var(--muted)}.rudder-controls{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:10px}.rudder-controls button{border:1px solid var(--border);background:rgba(255,255,255,.05);color:var(--ink);padding:7px 9px;border-radius:8px;font-size:7px;touch-action:none}.rudder-controls small{font-size:6px;color:var(--muted)}.nav-row{display:flex;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--border)}.nav-row>span:first-child{width:23px;color:#b2e5cc;font-size:15px}.nav-row div{display:flex;flex-direction:column;gap:3px;flex:1}.nav-row b{font-size:8px}.nav-row small{font-size:7px;color:var(--muted);line-height:1.4}.nav-row button{border:1px solid var(--border);background:rgba(255,255,255,.04);border-radius:7px;padding:5px 7px;font-size:6px;color:var(--ink)}.safe-tag{font-family:'DM Mono',monospace!important;font-size:6px!important;color:var(--accent)!important}.active-voyage{display:flex;align-items:center;gap:8px;margin-top:11px;padding:9px;border-radius:11px;background:rgba(107,204,166,.1);border:1px solid rgba(117,225,179,.2)}.active-voyage b{font-family:'DM Mono',monospace;font-size:7px;color:var(--accent)}.active-voyage small{flex:1;font-size:7px;color:var(--muted)}.pulse-dot{width:6px;height:6px;border-radius:50%;background:#92e2b5;box-shadow:0 0 9px #92e2b5;animation:pulse 1.3s infinite}@keyframes pulse{50%{opacity:.4}}.section-copy{margin:10px 0 0;font-size:7px;line-height:1.55;color:var(--muted)}
</style>
