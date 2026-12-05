<script>
  import DrawerShell from './DrawerShell.svelte';
  import { gameState, gameController } from '#stores/game';
  import { settings } from '#stores/settings';
  import { uiState } from '#stores/ui';
  import { formatIslandTime } from '#engines/timeOfDay.js';
  import { formatKeyboardBinding } from '#engines/inputBindings.js';

  const objectives = [
    { id: 'fire', title: 'Make fire', note: 'Tinder, kindling, fuel', icon: '♨' },
    { id: 'water', title: 'Find safe water', note: 'A coconut or boiled water', icon: '⌁' },
    { id: 'shelter', title: 'Build a lean-to', note: 'Sleep above the tide line', icon: '⌂' },
    { id: 'firstNight', title: 'Survive the first night', note: 'Keep warm and stay hydrated', icon: '☾' }
  ];
  const audioVolumeControls = [
    { key: 'volume', label: 'Master output', note: 'Overall game audio level' },
    { key: 'musicVolume', label: 'Adaptive music', note: 'Procedural island score and state layers' },
    { key: 'sfxVolume', label: 'Action sounds', note: 'Gathering, building, discovery and rescue cues' },
    { key: 'ambienceVolume', label: 'Ambience', note: 'Ocean, wind, fire and wildlife beds' }
  ];
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function setPreset(event) { $gameController?.setPreset?.(event.currentTarget.value); }
  function autoExplore() { $gameController?.autoExplore?.(); }
  function toggleAssist(name) { settings.update((value) => ({ ...value, [name]: !value[name] })); }
  function setFeedbackToggle(name, event) {
    const checked = event.currentTarget.checked;
    settings.update((value) => ({
      ...value,
      [name]: checked,
      ...(name === 'reducedMotion' ? { reducedMotionExplicit: true } : {}),
      ...(name === 'reduceFlashes' ? { reduceFlashesExplicit: true } : {})
    }));
  }
  function setShakeStrength(event) { settings.update((value) => ({ ...value, shakeStrength: Number(event.currentTarget.value) })); }
  function setAudioVolume(key, event) {
    const level = Math.max(0, Math.min(1, Number(event.currentTarget.value) / 100));
    settings.update((value) => ({ ...value, [key]: level }));
  }
  $: keyboardBindings = $settings.inputBindings?.keyboard || {};
  $: moveLabel = [keyboardBindings.moveForward, keyboardBindings.moveLeft, keyboardBindings.moveBackward, keyboardBindings.moveRight].map(formatKeyboardBinding).join('/');
  $: sprintLabel = formatKeyboardBinding(keyboardBindings.sprint);
  $: jumpLabel = formatKeyboardBinding(keyboardBindings.jump);
  $: interactLabel = formatKeyboardBinding(keyboardBindings.interact);
  $: time = formatIslandTime($gameState.clock);
  $: presetName = $settings.preset === 'calm' ? 'Calm Shores' : $settings.preset === 'hardcore' ? 'Hardcore Pro Sim' : 'Castaway';
</script>

<DrawerShell title="Survive & explore" eyebrow="FIELD NOTES · DAY {$gameState.day}" icon="⌂" subtitle="Your camp is the first landmark. The island rewards a steady pace." onClose={close}>
  <section class="survive-banner">
    <div class="sunrise-icon">☼</div>
    <div><small class="eyebrow">THE FIRST NIGHT</small><strong>{time} · Day {$gameState.day}</strong><p>{$gameState.weather === 'clear' ? 'Clear skies over the eastern shore.' : `${$gameState.weather} moving across the water.`}</p></div>
    <span class="tide-chip">{$gameState.tide > .18 ? 'FLOOD' : $gameState.tide < -.18 ? 'EBB' : 'MID'} TIDE</span>
  </section>

  <div class="drawer-section-head"><div><small class="eyebrow">TONIGHT'S PLAN</small><h3>Start with the essentials</h3></div><span class="progress-count">{Object.values($gameState.goals).filter(Boolean).slice(0,4).length}<i>/4</i></span></div>
  <div class="objective-list">
    {#each objectives as item, index}
      <div class:complete={$gameState.goals[item.id]} class="objective-row">
        <span class="objective-check">{#if $gameState.goals[item.id]}✓{:else}{index + 1}{/if}</span>
        <div class="objective-icon">{item.icon}</div>
        <div class="objective-copy"><strong>{item.title}</strong><small>{item.note}</small></div>
        <span class="objective-state">{$gameState.goals[item.id] ? 'DONE' : 'OPEN'}</span>
      </div>
    {/each}
  </div>

  <div class="divider"></div>
  <label class="field-label" for="preset">ASSIST PRESET</label>
  <select id="preset" class="select-control" value={$settings.preset} on:change={setPreset}>
    <option value="calm">Calm Shores · slow, forgiving, free building</option>
    <option value="castaway">Castaway · balanced survival</option>
    <option value="hardcore">Hardcore Pro Sim · temperature, one life</option>
  </select>
  <div class="preset-info"><span class="preset-icon">{presetName === 'Calm Shores' ? '☼' : presetName === 'Hardcore Pro Sim' ? '⚑' : '⌂'}</span><span><b>{presetName}</b><small>{presetName === 'Calm Shores' ? 'No hunger or thirst damage · passive wildlife · slower day' : presetName === 'Hardcore Pro Sim' ? 'Body temperature and infection risk · dangerous squalls · one life' : 'Fair vitals · alert wildlife · discovered landmarks on compass'}</small></span></div>

  <div class="divider"></div>
  <div class="row-between"><div><small class="eyebrow">FIELD SIMULATOR</small><h3>Control walkthrough</h3></div><button class="primary-button" on:click={autoExplore}>↗ Auto-Explore Ghost</button></div>
  <p class="section-copy">A clearly labelled control replay moves your survivor through a short route. It gathers no items; normal time and survival simulation keep running.</p>
  <div class="controls-mini"><span><kbd>{moveLabel}</kbd> Move · arrows too</span><span><kbd>{sprintLabel}</kbd> Sprint</span><span><kbd>{jumpLabel}</kbd> Jump / swim up</span><span><kbd>{interactLabel}</kbd> Interact</span></div>

  <div class="divider"></div>
  <div class="row-between"><div><small class="eyebrow">AUDIO MIX</small><h3>Island sound levels</h3></div><span class="mini-badge">4 BUSES</span></div>
  {#each audioVolumeControls as control (control.key)}
    <label class="range-row" for={`audio-${control.key}`}>
      <span><b>{control.label} · {Math.round($settings[control.key] * 100)}%</b><small>{control.note}</small></span>
      <input id={`audio-${control.key}`} type="range" min="0" max="100" step="1" value={$settings[control.key] * 100} on:input={(event) => setAudioVolume(control.key, event)} aria-label={`${control.label} volume`} />
    </label>
  {/each}
  <p class="section-copy audio-access-note">Mute or lower audio freely; discovery, survival, and action feedback still appears visually.</p>

  <div class="divider"></div>
  <div class="row-between"><div><small class="eyebrow">ACCESSIBILITY</small><h3>Calm-building helpers</h3></div><span class="mini-badge">{presetName === 'Calm Shores' ? 'ACTIVE' : 'AVAILABLE IN CALM'}</span></div>
  <label class="toggle-row"><span><b>Quick-Craft</b><small>Waive recipe costs in Calm Shores; gathering is still available.</small></span><input type="checkbox" checked={$settings.fastCraft} disabled={$settings.preset !== 'calm'} on:change={() => toggleAssist('fastCraft')} /><i></i></label>
  <label class="toggle-row"><span><b>Peaceful wildlife</b><small>Disable creature aggression while you explore.</small></span><input type="checkbox" checked={$settings.peacefulWildlife} on:change={() => toggleAssist('peacefulWildlife')} /><i></i></label>

  <div class="divider"></div>
  <div class="row-between"><div><small class="eyebrow">FEEDBACK ACCESS</small><h3>Visual & motion cues</h3></div><span class="mini-badge">U9 · U12 · U45</span></div>
  <label class="range-row" for="shake-strength"><span><b>Camera shake</b><small>Screen-relative impact movement · {$settings.shakeStrength}%</small></span><input id="shake-strength" type="range" min="0" max="100" step="5" value={$settings.shakeStrength} on:input={setShakeStrength} aria-label="Camera shake strength" /></label>
  <label class="toggle-row"><span><b>Reduce flashes</b><small>Replace full-screen signal flashes with a calm status cue.</small></span><input type="checkbox" checked={$settings.reduceFlashes} on:change={(event) => setFeedbackToggle('reduceFlashes', event)} /><i></i></label>
  <label class="toggle-row"><span><b>Reduced motion</b><small>Disable shake, sway, blur, hit-stop and particles; keep readable action cues.</small></span><input type="checkbox" checked={$settings.reducedMotion} on:change={(event) => setFeedbackToggle('reducedMotion', event)} /><i></i></label>
  <button class="accessibility-link" on:click={() => uiState.update((state) => ({ ...state, drawer: 'accessibility' }))}>Open all accessibility settings <span>→</span></button>
  {#if $gameState.player.diving}<div class="breath-warning" class:critical={$gameState.player.oxygen < 10}><b>OXYGEN</b><span>{$gameState.player.oxygen.toFixed(0)} s</span><small>Swim up with Space</small></div>{/if}
</DrawerShell>

<style>
  .survive-banner{display:flex;align-items:center;gap:12px;padding:13px;border-radius:17px;background:linear-gradient(115deg,rgba(220,153,108,.14),rgba(70,167,144,.09));border:1px solid rgba(224,192,155,.18)}
  .sunrise-icon{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:rgba(224,165,111,.14);color:#efc591;font-size:23px}.survive-banner>div:nth-child(2){display:flex;flex-direction:column;gap:3px;flex:1}.survive-banner strong{font-family:var(--font-display);font-size:12px}.survive-banner p{margin:0;color:var(--muted);font-size:8px}.tide-chip{font-family:'DM Mono',monospace;color:#b9e9db;font-size:7px;letter-spacing:.08em;padding:6px 7px;border-radius:10px;background:rgba(100,190,172,.11)}
  .drawer-section-head,.row-between{display:flex;justify-content:space-between;align-items:center;gap:12px}.drawer-section-head{margin:19px 0 10px}.drawer-section-head h3,.row-between h3{font-size:12px;margin:4px 0 0;font-weight:600}.progress-count{font-family:var(--font-display);font-size:20px;color:var(--accent)}.progress-count i{font-size:10px;font-style:normal;color:var(--muted)}
  .objective-list{display:flex;flex-direction:column;gap:6px}.objective-row{display:flex;align-items:center;gap:9px;padding:9px;border:1px solid var(--border);border-radius:13px;background:rgba(255,255,255,.025)}.objective-row.complete{border-color:rgba(125,218,181,.25);background:rgba(99,197,158,.07)}.objective-check{width:19px;height:19px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.2);border-radius:50%;font-size:8px;color:var(--muted)}.complete .objective-check{background:rgba(119,223,180,.22);border-color:rgba(135,240,196,.54);color:#b8f5d8}.objective-icon{width:26px;text-align:center;color:#b8e3cb;font-size:16px}.objective-copy{display:flex;flex-direction:column;gap:3px;flex:1}.objective-copy strong{font-size:9px}.objective-copy small{font-size:8px;color:var(--muted)}.objective-state{font-family:'DM Mono',monospace;color:var(--muted);font-size:6px;letter-spacing:.12em}.complete .objective-state{color:var(--accent)}
  .field-label{display:block;margin:2px 0 7px;font-family:'DM Mono',monospace;font-size:7px;letter-spacing:.16em;color:var(--muted)}.select-control{width:100%;padding:10px 12px;border-radius:11px;background:rgba(255,255,255,.06);border:1px solid var(--border);color:var(--ink);font-size:9px}.select-control option{background:#163032;color:#f4f4ec}.preset-info{display:flex;align-items:center;gap:9px;margin-top:9px;padding:10px;border-radius:12px;background:rgba(109,204,174,.07)}.preset-icon{font-size:17px;color:var(--accent)}.preset-info>span:last-child{display:flex;flex-direction:column;gap:3px}.preset-info b{font-size:9px}.preset-info small{font-size:8px;color:var(--muted);line-height:1.45}.primary-button{font-size:8px;padding:8px 10px;white-space:nowrap}.section-copy{margin:9px 0}.controls-mini{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}.controls-mini span{font-size:8px;color:var(--muted)}kbd{display:inline-block;margin-right:4px;padding:3px 5px;border-radius:5px;background:rgba(255,255,255,.08);border:1px solid var(--border);font-family:'DM Mono',monospace;color:var(--ink);font-size:6px}
  .mini-badge{border-radius:8px;padding:5px 7px;background:rgba(118,217,183,.1);font-family:'DM Mono',monospace;color:var(--accent);font-size:6px;letter-spacing:.1em}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:11px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;cursor:pointer}.toggle-row span{display:flex;flex-direction:column;gap:3px}.toggle-row b{font-size:9px}.toggle-row small{font-size:7px;color:var(--muted)}.toggle-row input{appearance:none;width:29px;height:16px;border-radius:12px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:.2s}.toggle-row input:before{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#b4c4bc;transition:.2s}.toggle-row input:checked{background:rgba(111,218,182,.45)}.toggle-row input:checked:before{left:15px;background:#a3efd0}.toggle-row input:disabled{opacity:.33;cursor:not-allowed}.breath-warning{display:flex;gap:8px;align-items:center;padding:9px 12px;border-radius:12px;background:rgba(202,87,68,.18);color:#ffb28d}.breath-warning small{margin-left:auto;font-size:8px;color:var(--muted)}.breath-warning.critical{animation:pulse 1s infinite}@keyframes pulse{50%{opacity:.55}}
  .accessibility-link{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:12px;padding:10px 11px;border:1px solid var(--border);border-radius:10px;background:rgba(111,218,182,.1);color:var(--accent);font-size:8px;font-weight:650;cursor:pointer}.accessibility-link span{font-size:12px}
  .range-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:11px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.018)}.range-row span{display:flex;flex-direction:column;gap:3px}.range-row b{font-size:9px}.range-row small{font-size:7px;color:var(--muted)}.range-row input[type=range]{width:86px;height:4px;accent-color:#9de0bb;cursor:pointer}.range-row input[type=range]:focus-visible,.toggle-row input[type=checkbox]:focus-visible{outline:2px solid var(--accent);outline-offset:4px}.range-row input[type=range]:disabled{opacity:.35;cursor:not-allowed}.audio-access-note{font-size:7px;color:var(--muted);line-height:1.45}
</style>
