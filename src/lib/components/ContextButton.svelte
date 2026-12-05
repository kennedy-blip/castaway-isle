<script>
  import { gameController } from '#stores/game';
  import { settings } from '#stores/settings';
  import { formatKeyboardBinding } from '#engines/inputBindings.js';
  export let action = { label: 'Gather', icon: '✦', enabled: true };
  let holding = false;
  let holdFired = false;
  let holdTimer;
  $: interactionKey = formatKeyboardBinding($settings.inputBindings?.keyboard?.interact);
  function trigger() {
    if ($gameController?.interact) $gameController.interact();
  }
  function startHold() {
    holding = true;
    holdFired = false;
    holdTimer = setTimeout(() => { if (holding) { holdFired = true; $gameController?.use?.(); } }, 520);
  }
  function endHold() { holding = false; clearTimeout(holdTimer); }
  function clickAction() { if (!holdFired) trigger(); holdFired = false; endHold(); }
</script>

<button class:unavailable={!action.enabled} class:pressing={holding} class="context-button glass-button" aria-label={`${action.label}, tap to interact, hold to use`} on:pointerdown={startHold} on:pointerup={endHold} on:pointerleave={endHold} on:click={clickAction}>
  <span class="action-icon">{action.icon}</span>
  <span class="action-copy"><small>INTERACT</small><b>{action.label}</b></span>
  <span class="action-key">{interactionKey}</span>
</button>

<style>
  .context-button{position:absolute;right:30px;bottom:32px;min-width:155px;height:65px;padding:0 17px;border-radius:22px;display:flex;align-items:center;gap:13px;color:#f7f7ef;text-align:left;z-index:12;cursor:pointer;transition:.2s;touch-action:none}
  .context-button:hover{transform:translateY(-2px);border-color:rgba(157,246,212,.64);box-shadow:0 10px 35px rgba(8,28,26,.32),0 0 24px rgba(118,224,191,.12)}
  .context-button.pressing{transform:scale(.96)}
  .action-icon{width:36px;height:36px;border-radius:13px;display:grid;place-items:center;background:rgba(126,223,194,.17);border:1px solid rgba(152,239,211,.35);font-size:19px;color:#a6efd2}
  .action-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
  .action-copy small{font-size:7px;letter-spacing:.16em;color:rgba(239,244,236,.52)}
  .action-copy b{font-size:11px;font-weight:600;white-space:nowrap}
  .action-key{display:grid;place-items:center;margin-left:auto;width:23px;height:23px;border-radius:7px;border:1px solid rgba(255,255,255,.22);color:rgba(255,255,255,.72);font-size:9px;font-weight:700}
  .unavailable{opacity:.76}
  @media(max-width:620px){.context-button{right:14px;bottom:84px;min-width:55px;width:56px;height:56px;padding:0;justify-content:center;border-radius:19px}.action-copy,.action-key{display:none}.action-icon{width:35px;height:35px}}
</style>
