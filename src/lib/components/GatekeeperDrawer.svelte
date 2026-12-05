<script>
  import DrawerShell from './DrawerShell.svelte';
  import { uiState } from '#stores/ui';
  import { gameState } from '#stores/game';
  import { permissionState, requestCapability, useSimulator, refreshCapabilities } from '#engines/permissionGatekeeper.js';
  import { onMount } from 'svelte';
  let busy = '';
  onMount(() => { refreshCapabilities(); });
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  async function request(id) {
    busy = id;
    const result = await requestCapability(id);
    if (!result.ok) gameState.notify(result.reason, 'warning');
    busy = '';
  }
  function simulator(id) { useSimulator(id); }
</script>

<DrawerShell title="Permission gatekeeper" eyebrow="SENSORS · DEVICE LOCAL" icon="⌁" subtitle="Every real sensor is opt-in. Simulators are labelled and work offline." onClose={close}>
  <div class="gate-notice"><span>◎</span><p><b>Permission comes first.</b> Nothing is requested until you choose an Enable button. Sensor data is used locally for play.</p></div>
  <div class="capability-list">
    {#each Object.values($permissionState) as capability}
      <article class="capability-card">
        <div class="capability-icon">{capability.icon}</div>
        <div class="capability-main">
          <div class="capability-title"><strong>{capability.name}</strong><span class:active={capability.status === 'ACTIVE'} class:simulated={capability.status === 'SIMULATOR ACTIVE'} class="status-pill">{capability.status}</span></div>
          <p>{capability.realPath}</p>
          <small class="cap-detail">{capability.detail}</small>
          <div class="cap-buttons"><button class="soft-button" disabled={busy === capability.id} on:click={() => request(capability.id)}>{busy === capability.id ? 'Checking…' : capability.status === 'ACTIVE' ? 'Check again' : 'Enable real sensor'}</button><button class="quiet-button simulator" on:click={() => simulator(capability.id)}>Use Simulator</button></div>
          <small class="sim-note">SIMULATOR: {capability.simulator}</small>
        </div>
      </article>
    {/each}
  </div>
  <div class="sensor-footnote"><b>Web capability note</b><span>On a browser, IMU sampling is device/browser-capped and is not 200 Hz. That rate is only available from the native Android plugin.</span></div>
</DrawerShell>

<style>
  .gate-notice{display:flex;align-items:flex-start;gap:10px;padding:12px;border:1px solid rgba(123,225,188,.19);border-radius:14px;background:rgba(97,191,152,.08);margin-bottom:12px}.gate-notice>span{color:var(--accent);font-size:17px}.gate-notice p{margin:0;color:var(--muted);font-size:8px;line-height:1.55}.gate-notice b{color:var(--ink)}.capability-list{display:flex;flex-direction:column;gap:7px}.capability-card{display:flex;gap:10px;padding:10px;border:1px solid var(--border);border-radius:14px;background:rgba(255,255,255,.025)}.capability-icon{width:29px;height:29px;display:grid;place-items:center;border-radius:10px;background:rgba(110,204,167,.09);color:var(--accent);font-size:15px;flex:none}.capability-main{flex:1;min-width:0}.capability-title{display:flex;align-items:center;gap:7px;justify-content:space-between}.capability-title strong{font-size:9px}.status-pill{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.08em;color:#e5b27f;padding:4px 6px;border-radius:7px;background:rgba(205,145,95,.12);white-space:nowrap}.status-pill.active{color:#9ce4bf;background:rgba(80,190,141,.15)}.status-pill.simulated{color:#b3caeb;background:rgba(102,137,190,.16)}.capability-main p{font-size:7px;line-height:1.45;color:var(--muted);margin:5px 0}.cap-detail{display:block;font-size:7px;color:#d2dfd4;opacity:.76}.cap-buttons{display:flex;gap:5px;margin-top:7px}.cap-buttons button{font-size:7px;padding:6px 8px}.sim-note{display:block;color:var(--muted);font-size:6px;line-height:1.4;margin-top:6px}.sensor-footnote{display:flex;flex-direction:column;gap:4px;margin-top:12px;padding:10px 11px;border-left:2px solid rgba(237,173,114,.55);background:rgba(215,161,112,.05);color:var(--muted);font-size:7px;line-height:1.5}.sensor-footnote b{color:var(--ink)}
</style>
