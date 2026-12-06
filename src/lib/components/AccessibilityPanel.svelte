<script>
  import DrawerShell from './DrawerShell.svelte';
  import InputRemapPanel from './InputRemapPanel.svelte';
  import { settings } from '#stores/settings';
  import { gameState, gameController } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { companionOrDefault, createCompanionChoice } from '#engines/companionAI.js';
  import { SUPPORTED_LOCALES, translate } from '#lib/i18n/index.js';

  const colorPalettes = [
    { id: 'standard', label: 'Standard' },
    { id: 'deuteranopia', label: 'Deuteranopia-safe' },
    { id: 'protanopia', label: 'Protanopia-safe' },
    { id: 'tritanopia', label: 'Tritanopia-safe' }
  ];
  const audioControls = [
    { key: 'volume', label: 'Master output' },
    { key: 'musicVolume', label: 'Music' },
    { key: 'sfxVolume', label: 'Action sounds' },
    { key: 'ambienceVolume', label: 'Ambience' }
  ];
  const holdActions = [
    { key: 'sprint', label: 'Sprint' },
    { key: 'crouch', label: 'Crouch / dive' }
  ];

  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function chooseCompanion(species) {
    if (typeof $gameController?.setCompanion === 'function') {
      $gameController.setCompanion(species);
      return;
    }
    const companion = createCompanionChoice(species, $gameState.companion);
    if (companion) gameState.patch({ companion });
  }
  function setBoolean(name, event) {
    const checked = event.currentTarget.checked;
    settings.update((value) => ({
      ...value,
      [name]: checked,
      ...(name === 'reducedMotion' ? { reducedMotionExplicit: true } : {}),
      ...(name === 'reduceFlashes' ? { reduceFlashesExplicit: true } : {})
    }));
  }
  function setNumber(name, event) {
    settings.update((value) => ({
      ...value,
      [name]: Number(event.currentTarget.value),
      ...(name === 'cameraSway' ? { cameraSwayExplicit: true } : {})
    }));
  }
  function setAudioVolume(key, event) {
    settings.update((value) => ({ ...value, [key]: Math.max(0, Math.min(1, Number(event.currentTarget.value) / 100)) }));
  }
  function setHoldMode(action, event) {
    settings.update((value) => ({ ...value, holdModes: { ...value.holdModes, [action]: event.currentTarget.value } }));
  }
  function setPalette(event) {
    settings.update((value) => ({ ...value, colorPalette: event.currentTarget.value }));
  }
  function setLocale(event) {
    settings.update((value) => ({ ...value, locale: event.currentTarget.value }));
  }
  function followSystemMotion() {
    const prefersReduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    settings.update((value) => ({
      ...value,
      reducedMotion: prefersReduced,
      reduceFlashes: prefersReduced,
      cameraSway: prefersReduced ? 0 : 35,
      reducedMotionExplicit: false,
      reduceFlashesExplicit: false,
      cameraSwayExplicit: false
    }));
  }
  $: currentCompanion = companionOrDefault($gameState.companion);
</script>

<DrawerShell title="Accessibility" eyebrow="PERSONAL SETTINGS · SAVED ON THIS DEVICE" icon="◉" subtitle="Adjust captions, controls, sound, colour, text size, motion, and your island companion." onClose={close} wide>
  <section aria-labelledby="companion-heading">
    <div class="section-heading"><div><small class="eyebrow">WORLD COMPANION · SAVED WITH ISLAND</small><h3 id="companion-heading">Choose who walks beside you</h3></div><span class="mini-badge">DOG DEFAULT</span></div>
    <p class="section-copy companion-note">A dog follows by default and stays in view beside you. Switch to a cat here; your choice is saved with this island.</p>
    <div class="pet-choice-grid" role="group" aria-label="Choose your island companion">
      <button type="button" class:chosen={currentCompanion.species === 'dog'} class="pet-choice" aria-pressed={currentCompanion.species === 'dog'} on:click={() => chooseCompanion('dog')}>
        <span class="pet-emoji" aria-hidden="true">🐕</span><span class="pet-choice-copy"><b>Dog</b><small>Default trail companion</small></span><span class="choice-check" aria-hidden="true">{currentCompanion.species === 'dog' ? '✓' : '+'}</span>
      </button>
      <button type="button" class:chosen={currentCompanion.species === 'cat'} class="pet-choice" aria-pressed={currentCompanion.species === 'cat'} on:click={() => chooseCompanion('cat')}>
        <span class="pet-emoji" aria-hidden="true">🐈</span><span class="pet-choice-copy"><b>Cat</b><small>Quiet trail companion</small></span><span class="choice-check" aria-hidden="true">{currentCompanion.species === 'cat' ? '✓' : '+'}</span>
      </button>
    </div>
  </section>

  <div class="divider"></div>
  <section aria-labelledby="language-heading">
    <div class="section-heading"><div><small class="eyebrow">LANGUAGE · U52</small><h3 id="language-heading">{translate($settings.locale, 'language.title')}</h3></div><span class="mini-badge">PARTIAL · REVIEWED</span></div>
    <label class="select-row" for="ui-language"><span><b>{translate($settings.locale, 'language.title')}</b><small>{translate($settings.locale, 'language.description')}</small></span><select id="ui-language" value={$settings.locale} on:change={setLocale}>{#each SUPPORTED_LOCALES as locale (locale.id)}<option value={locale.id} lang={locale.tag}>{locale.nativeName}</option>{/each}</select></label>
    <p class="section-copy contrast-note">{translate($settings.locale, 'language.note')}</p>
  </section>

  <div class="divider"></div>
  <section aria-labelledby="caption-heading">
    <div class="section-heading"><div><small class="eyebrow">CAPTIONS · U42</small><h3 id="caption-heading">Spoken lines & sound cues</h3></div><span class="mini-badge">2 LINES DEFAULT</span></div>
    <label class="toggle-row"><span><b>Show captions</b><small>Settler dialogue and important environmental and action sounds.</small></span><input type="checkbox" checked={$settings.captionsEnabled} on:change={(event) => setBoolean('captionsEnabled', event)} /><i></i></label>
    <label class="range-row" for="caption-size"><span><b>Caption size · {$settings.captionSize}%</b><small>80–200% of the default sans-serif caption size.</small></span><input id="caption-size" type="range" min="80" max="200" step="5" value={$settings.captionSize} on:input={(event) => setNumber('captionSize', event)} aria-label="Caption size" /></label>
    <label class="select-row" for="caption-lines"><span><b>Maximum lines</b><small>Choose the caption block line limit.</small></span><select id="caption-lines" value={$settings.captionLines} on:change={(event) => setNumber('captionLines', event)}><option value="1">1 line</option><option value="2">2 lines</option><option value="3">3 lines</option></select></label>
    <label class="toggle-row"><span><b>Solid caption background</b><small>Use an opaque black panel behind captions.</small></span><input type="checkbox" checked={$settings.captionSolidBackground} on:change={(event) => setBoolean('captionSolidBackground', event)} /><i></i></label>
  </section>

  <div class="divider"></div>
  <section aria-labelledby="display-heading">
    <div class="section-heading"><div><small class="eyebrow">DISPLAY · U43–U44</small><h3 id="display-heading">Colour, contrast & text</h3></div><span class="mini-badge">ICONS + VALUES</span></div>
    <label class="select-row" for="color-palette"><span><b>Colour-blind palette</b><small>Safe indicator palettes for common colour-vision differences.</small></span><select id="color-palette" value={$settings.colorPalette} on:change={setPalette}>{#each colorPalettes as palette}<option value={palette.id}>{palette.label}</option>{/each}</select></label>
    <label class="toggle-row"><span><b>High-contrast interface</b><small>Solid dark surfaces, bright text and stronger borders (7:1 target).</small></span><input type="checkbox" checked={$settings.highContrast} on:change={(event) => setBoolean('highContrast', event)} /><i></i></label>
    <label class="range-row" for="ui-scale"><span><b>UI & text scale · {$settings.uiScale}%</b><small>Scale interface and text from 80% to 200%.</small></span><input id="ui-scale" type="range" min="80" max="200" step="5" value={$settings.uiScale} on:input={(event) => setNumber('uiScale', event)} aria-label="UI and text scale" /></label>
    <p class="section-copy contrast-note">Vital rings pair colour with a symbol and number; compass landmarks use distinct letter markers. Core interface text targets at least 4.5:1 contrast by default.</p>
  </section>

  <div class="divider"></div>
  <section aria-labelledby="input-heading">
    <div class="section-heading"><div><small class="eyebrow">INPUT · U44</small><h3 id="input-heading">Sensitivity & hold behaviour</h3></div><span class="mini-badge">KEYBOARD + PAD</span></div>
    <label class="range-row" for="look-sensitivity"><span><b>Look sensitivity · {$settings.lookSensitivity.toFixed(4)}</b><small>Mouse, touch, gyro, and gamepad camera response.</small></span><input id="look-sensitivity" type="range" min="0.001" max="0.01" step="0.0002" value={$settings.lookSensitivity} on:input={(event) => setNumber('lookSensitivity', event)} aria-label="Look sensitivity" /></label>
    <label class="range-row" for="gamepad-deadzone"><span><b>Gamepad stick deadzone · {Math.round($settings.gamepadDeadzone * 100)}%</b><small>Ignore stick drift below this threshold.</small></span><input id="gamepad-deadzone" type="range" min="0" max="0.45" step="0.01" value={$settings.gamepadDeadzone} on:input={(event) => setNumber('gamepadDeadzone', event)} aria-label="Gamepad stick deadzone" /></label>
    {#each holdActions as action (action.key)}
      <label class="select-row" for={`hold-mode-${action.key}`}><span><b>{action.label} behaviour</b><small>Choose whether pressing holds or toggles this action.</small></span><select id={`hold-mode-${action.key}`} value={$settings.holdModes[action.key]} on:change={(event) => setHoldMode(action.key, event)}><option value="hold">Hold</option><option value="toggle">Toggle</option></select></label>
    {/each}
    <InputRemapPanel />
  </section>

  <div class="divider"></div>
  <section aria-labelledby="audio-heading">
    <div class="section-heading"><div><small class="eyebrow">AUDIO · U44</small><h3 id="audio-heading">Mix & channel layout</h3></div><span class="mini-badge">4 LEVELS</span></div>
    {#each audioControls as control (control.key)}
      <label class="range-row" for={`access-audio-${control.key}`}><span><b>{control.label} · {Math.round($settings[control.key] * 100)}%</b><small>Independent level control.</small></span><input id={`access-audio-${control.key}`} type="range" min="0" max="100" step="1" value={$settings[control.key] * 100} on:input={(event) => setAudioVolume(control.key, event)} aria-label={`${control.label} audio level`} /></label>
    {/each}
    <label class="toggle-row"><span><b>Mono audio</b><small>Fold left and right channels into a single centre mix.</small></span><input type="checkbox" checked={$settings.monoAudio} on:change={(event) => setBoolean('monoAudio', event)} /><i></i></label>
  </section>

  <div class="divider"></div>
  <section aria-labelledby="motion-heading">
    <div class="section-heading"><div><small class="eyebrow">MOTION · U45</small><h3 id="motion-heading">Camera comfort</h3></div><span class="mini-badge">PERSISTENT</span></div>
    <label class="toggle-row"><span><b>Reduced motion</b><small>Honours the system preference unless you choose otherwise; disables shake, sway, blur and hit-stop.</small></span><input type="checkbox" checked={$settings.reducedMotion} on:change={(event) => setBoolean('reducedMotion', event)} /><i></i></label>
    <div class="system-motion-row"><span>{$settings.reducedMotionExplicit || $settings.reduceFlashesExplicit || $settings.cameraSwayExplicit ? 'Custom motion choices active' : 'Following system preference'}</span><button class="quiet-button" on:click={followSystemMotion}>Use system preference</button></div>
    <label class="range-row" for="shake-strength"><span><b>Camera shake · {$settings.shakeStrength}%</b><small>Adjust impact shake strength; set to zero to remove it.</small></span><input id="shake-strength" type="range" min="0" max="100" step="5" value={$settings.shakeStrength} on:input={(event) => setNumber('shakeStrength', event)} aria-label="Camera shake strength" /></label>
    <label class="toggle-row"><span><b>Motion blur</b><small>Subtle camera-motion blur. Automatically suppressed with reduced motion.</small></span><input type="checkbox" checked={$settings.motionBlur} on:change={(event) => setBoolean('motionBlur', event)} /><i></i></label>
    <label class="range-row" for="field-of-view"><span><b>Field of view · {$settings.fieldOfView}°</b><small>Camera lens angle from 50° to 100°.</small></span><input id="field-of-view" type="range" min="50" max="100" step="1" value={$settings.fieldOfView} on:input={(event) => setNumber('fieldOfView', event)} aria-label="Field of view" /></label>
    <label class="range-row" for="camera-sway"><span><b>Camera sway · {$settings.cameraSway}%</b><small>First-person movement sway; set to zero to switch it off.</small></span><input id="camera-sway" type="range" min="0" max="100" step="5" value={$settings.cameraSway} on:input={(event) => setNumber('cameraSway', event)} aria-label="Camera sway strength" /></label>
    <label class="toggle-row"><span><b>Reduce flashes</b><small>Replace the signal flash with a steady status cue.</small></span><input type="checkbox" checked={$settings.reduceFlashes} on:change={(event) => setBoolean('reduceFlashes', event)} /><i></i></label>
  </section>

  <details class="store-disclosure">
    <summary>Accessibility disclosure for the store page</summary>
    <p>Castaway Isle includes adjustable captions for settler dialogue and selected action, wildlife, weather and underwater cues; keyboard and gamepad remapping (including sticks and triggers); hold/toggle actions; independent audio levels and mono output; colour palettes, high contrast, 80–200% UI scale; and reduced-motion controls for shake, blur, sway and field of view. Captions are provided for meaningful cues, not every continuous ambient sound.</p>
  </details>
</DrawerShell>

<style>
  .section-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:9px}.section-heading h3{margin:4px 0 0;font-size:12px;font-weight:650}.mini-badge{flex:none;border-radius:8px;padding:5px 7px;background:rgba(118,217,183,.1);font-family:'DM Mono',monospace;color:var(--accent);font-size:6px;letter-spacing:.1em}.toggle-row,.range-row,.select-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:9px 0;padding:9px 10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}.toggle-row{cursor:pointer}.toggle-row>span,.range-row>span,.select-row>span{display:flex;flex-direction:column;gap:3px;min-width:0}.toggle-row b,.range-row b,.select-row b{font-size:9px}.toggle-row small,.range-row small,.select-row small{font-size:7px;line-height:1.4;color:var(--muted)}.toggle-row input[type=checkbox]{appearance:none;flex:none;width:31px;height:18px;border-radius:12px;background:rgba(255,255,255,.16);position:relative;cursor:pointer;transition:.18s}.toggle-row input[type=checkbox]:before{content:"";position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#c1ccc6;transition:.18s}.toggle-row input[type=checkbox]:checked{background:rgba(111,218,182,.5)}.toggle-row input[type=checkbox]:checked:before{left:15px;background:#a3efd0}.range-row input[type=range]{width:112px;flex:none;accent-color:var(--accessibility-accent,var(--accent));cursor:pointer}.select-row select{max-width:48%;min-width:115px;padding:7px 8px;border:1px solid var(--border);border-radius:8px;background:#122426;color:var(--ink);font-size:8px}.contrast-note{padding:7px 9px;border-left:2px solid var(--accessibility-accent,var(--accent));font-size:8px;line-height:1.5}.companion-note{margin:0 0 9px;font-size:8px;line-height:1.5;color:var(--muted)}.pet-choice-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pet-choice{display:flex;align-items:center;gap:9px;min-width:0;padding:10px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025);color:var(--ink);text-align:left;cursor:pointer;transition:border-color .18s,background .18s}.pet-choice:hover,.pet-choice.chosen{border-color:rgba(142,226,182,.52);background:rgba(114,204,159,.11)}.pet-emoji{display:grid;place-items:center;width:32px;height:32px;flex:none;border-radius:9px;background:rgba(255,255,255,.055);font-size:19px}.pet-choice-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}.pet-choice-copy b{font-size:9px}.pet-choice-copy small{font-size:7px;color:var(--muted)}.choice-check{color:#a9e8c5;font-size:12px}.pet-choice:focus-visible{outline:2px solid var(--accessibility-accent,var(--accent));outline-offset:2px}.store-disclosure{margin-top:16px;padding:10px 11px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025)}.store-disclosure summary{cursor:pointer;font-size:9px;font-weight:650}.store-disclosure p{font-size:8px;line-height:1.55;color:var(--muted)}
  .system-motion-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0;color:var(--ink);font-size:8px}.quiet-button{flex:none;padding:7px 9px;border:1px solid #8a9995;border-radius:999px;background:#1c2928;color:#fff;font:inherit;cursor:pointer}.quiet-button:focus-visible{outline:3px solid #fff;outline-offset:3px}
  :global(:root[data-high-contrast="true"]) .toggle-row input[type=checkbox]{border:1px solid #fff}
  @media(max-width:440px){.range-row input[type=range]{width:88px}.select-row select{min-width:95px;font-size:7px}}
</style>
