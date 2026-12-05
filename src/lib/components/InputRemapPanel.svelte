<script>
  import { onDestroy } from 'svelte';
  import { settings } from '#stores/settings';
  import {
    GAMEPAD_AXIS_LABELS,
    GAMEPAD_BUTTON_LABELS,
    createDefaultInputBindings,
    formatKeyboardBinding
  } from '#engines/inputBindings.js';

  const keyboardControls = [
    { action: 'moveForward', label: 'Move forward' },
    { action: 'moveBackward', label: 'Move backward' },
    { action: 'moveLeft', label: 'Move left' },
    { action: 'moveRight', label: 'Move right' },
    { action: 'sprint', label: 'Sprint' },
    { action: 'crouch', label: 'Crouch / dive' },
    { action: 'jump', label: 'Jump / swim up' },
    { action: 'interact', label: 'Interact' },
    { action: 'use', label: 'Use item' },
    { action: 'drop', label: 'Drop item' },
    { action: 'journal', label: 'Journal' },
    { action: 'firstPerson', label: 'Camera view' },
    { action: 'escape', label: 'Close / back' },
    { action: 'hotbar1', label: 'Hotbar slot 1' },
    { action: 'hotbar2', label: 'Hotbar slot 2' },
    { action: 'hotbar3', label: 'Hotbar slot 3' },
    { action: 'hotbar4', label: 'Hotbar slot 4' },
    { action: 'hotbar5', label: 'Hotbar slot 5' }
  ];
  const gamepadAxes = [
    { action: 'moveX', label: 'Move left / right' },
    { action: 'moveY', label: 'Move forward / back' },
    { action: 'lookX', label: 'Look left / right' },
    { action: 'lookY', label: 'Look up / down' }
  ];
  const gamepadButtons = [
    { action: 'jump', label: 'Jump' },
    { action: 'sprint', label: 'Sprint' },
    { action: 'crouch', label: 'Crouch / dive' },
    { action: 'interact', label: 'Interact' },
    { action: 'use', label: 'Use item' },
    { action: 'drop', label: 'Drop item' },
    { action: 'journal', label: 'Journal' },
    { action: 'firstPerson', label: 'Camera view' },
    { action: 'escape', label: 'Close / back' }
  ];
  let captureAction = null;

  $: keyboard = $settings.inputBindings?.keyboard || {};
  $: gamepad = $settings.inputBindings?.gamepad || { axes: {}, invert: {}, buttons: {} };

  function stopCapture() {
    if (typeof window !== 'undefined') window.removeEventListener('keydown', captureKeyboardKey, true);
    captureAction = null;
  }
  function captureKeyboardKey(event) {
    if (event.repeat) return;
    event.preventDefault();
    event.stopImmediatePropagation?.();
    if (event.code !== 'Escape' && captureAction) {
      const action = captureAction;
      settings.update((value) => ({
        ...value,
        inputBindings: {
          ...value.inputBindings,
          keyboard: { ...value.inputBindings.keyboard, [action]: event.code }
        }
      }));
    }
    stopCapture();
  }
  function startCapture(action) {
    stopCapture();
    captureAction = action;
    window.addEventListener('keydown', captureKeyboardKey, true);
  }
  function setGamepadAxis(action, event) {
    const axis = Number(event.currentTarget.value);
    settings.update((value) => ({
      ...value,
      inputBindings: {
        ...value.inputBindings,
        gamepad: { ...value.inputBindings.gamepad, axes: { ...value.inputBindings.gamepad.axes, [action]: axis } }
      }
    }));
  }
  function setGamepadInvert(action, event) {
    settings.update((value) => ({
      ...value,
      inputBindings: {
        ...value.inputBindings,
        gamepad: { ...value.inputBindings.gamepad, invert: { ...value.inputBindings.gamepad.invert, [action]: event.currentTarget.checked } }
      }
    }));
  }
  function setGamepadButton(action, event) {
    const button = Number(event.currentTarget.value);
    settings.update((value) => ({
      ...value,
      inputBindings: {
        ...value.inputBindings,
        gamepad: { ...value.inputBindings.gamepad, buttons: { ...value.inputBindings.gamepad.buttons, [action]: button } }
      }
    }));
  }
  function resetBindings() {
    settings.update((value) => ({ ...value, inputBindings: createDefaultInputBindings() }));
  }

  onDestroy(stopCapture);
</script>

<section class="input-remap" aria-labelledby="keyboard-remap-title">
  <div class="remap-heading"><div><small class="eyebrow">KEYBOARD</small><h4 id="keyboard-remap-title">Rebind every action</h4></div><button class="quiet-button reset-button" on:click={resetBindings}>Restore defaults</button></div>
  <p class="section-copy">Choose Rebind, then press the key you want to use. Settings are saved with this profile.</p>
  <div class="keyboard-bindings">
    {#each keyboardControls as control (control.action)}
      <div class="binding-row">
        <span>{control.label}</span>
        <button class:capturing={captureAction === control.action} class="binding-key" aria-pressed={captureAction === control.action} on:click={() => startCapture(control.action)}>
          {captureAction === control.action ? 'Press a key…' : formatKeyboardBinding(keyboard[control.action])}
        </button>
      </div>
    {/each}
  </div>

  <div class="gamepad-heading"><div><small class="eyebrow">GAMEPAD</small><h4>Sticks, buttons & triggers</h4></div></div>
  <p class="section-copy">Standard gamepad axes and buttons can be reassigned. Trigger axes are available as buttons 6 and 7.</p>
  <div class="gamepad-bindings">
    {#each gamepadAxes as control (control.action)}
      <label class="binding-row" for={`axis-${control.action}`}>
        <span>{control.label}</span>
        <select id={`axis-${control.action}`} value={gamepad.axes?.[control.action] ?? 0} on:change={(event) => setGamepadAxis(control.action, event)}>
          {#each GAMEPAD_AXIS_LABELS as label, index}<option value={index}>{label}</option>{/each}
        </select>
        {#if control.action === 'moveY' || control.action === 'lookY'}
          <span class="invert-control"><input type="checkbox" checked={Boolean(gamepad.invert?.[control.action])} on:change={(event) => setGamepadInvert(control.action, event)} /> Invert</span>
        {/if}
      </label>
    {/each}
    {#each gamepadButtons as control (control.action)}
      <label class="binding-row" for={`button-${control.action}`}>
        <span>{control.label}</span>
        <select id={`button-${control.action}`} value={gamepad.buttons?.[control.action] ?? -1} on:change={(event) => setGamepadButton(control.action, event)}>
          <option value="-1">Unbound</option>
          {#each GAMEPAD_BUTTON_LABELS as label, index}<option value={index}>{index} · {label}</option>{/each}
        </select>
      </label>
    {/each}
  </div>
</section>

<style>
  .input-remap h4{margin:4px 0 0;font-size:11px;font-weight:650}.remap-heading,.gamepad-heading{display:flex;justify-content:space-between;align-items:center;gap:8px}.gamepad-heading{margin-top:16px}.reset-button{padding:6px 8px;font-size:7px;white-space:nowrap}.section-copy{margin:7px 0 9px;font-size:8px;line-height:1.5}
  .keyboard-bindings,.gamepad-bindings{display:grid;grid-template-columns:1fr 1fr;gap:5px}.binding-row{display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0;padding:6px 7px;border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.025);font-size:7px;color:var(--ink)}.binding-row>span:first-child{min-width:0;line-height:1.25}.binding-key{flex:none;min-width:43px;max-width:105px;padding:5px 6px;border:1px solid var(--border);border-radius:7px;background:rgba(255,255,255,.07);color:var(--ink);font-family:'DM Mono',monospace;font-size:7px;cursor:pointer}.binding-key.capturing{min-width:94px;border-color:var(--accent);color:var(--accent)}.binding-row select{min-width:88px;max-width:132px;padding:5px 6px;border:1px solid var(--border);border-radius:7px;background:#122426;color:var(--ink);font-size:7px}.invert-control{display:flex;align-items:center;gap:3px;flex:none;font-size:6px;color:var(--muted)}.invert-control input{accent-color:var(--accent)}
  @media(max-width:440px){.keyboard-bindings,.gamepad-bindings{grid-template-columns:1fr}.binding-row select{max-width:58%}}
</style>
