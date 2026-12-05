<script>
  import { syncQueueState, flushSyncQueue } from '#db/syncQueue.js';
  import { onMount } from 'svelte';
  let working = false;
  async function syncNow() { working = true; await flushSyncQueue(); working = false; }
  onMount(() => { return () => {}; });
</script>

<div class="sync-panel">
  <div class="sync-summary"><div><small class="eyebrow">OFFLINE-FIRST QUEUE</small><b>{ $syncQueueState.online ? 'Online · ready to sync' : 'Offline · safely queued' }</b></div><button class="sync-button" disabled={working || !$syncQueueState.online} on:click={syncNow}>{working?'Syncing…':'Sync now'}</button></div>
  <div class="sync-counts"><span><i class="pending-dot"></i>{$syncQueueState.pending} pending</span><span><i class="syncing-dot"></i>{$syncQueueState.syncing} syncing</span><span><i class="done-dot"></i>{$syncQueueState.done} done</span></div>
  <div class="sync-items">{#if !$syncQueueState.items.length}<small class="empty-sync">No queued changes. Your local save is safe on this device.</small>{/if}{#each [...$syncQueueState.items].reverse().slice(0,8) as item}<div class="sync-item"><span class:done={item.status==='done'} class:syncing={item.status==='syncing'} class="queue-status">{item.status}</span><b>{item.type}</b><small>{item.retries ? `${item.retries} retry${item.retries===1?'':'ies'}` : 'first attempt'}</small>{#if item.lastError}<small class="sync-error">{item.lastError}</small>{/if}</div>{/each}</div>
</div>

<style>
  .sync-panel{padding:10px;border:1px solid var(--border);border-radius:13px;background:rgba(255,255,255,.025)}.sync-summary{display:flex;align-items:center;justify-content:space-between;gap:8px}.sync-summary>div{display:flex;flex-direction:column;gap:4px}.sync-summary b{font-size:8px}.sync-button{padding:6px 8px;border-radius:7px;border:1px solid rgba(130,225,185,.28);background:rgba(91,185,145,.12);color:var(--ink);font-size:7px;cursor:pointer}.sync-button:disabled{opacity:.4}.sync-counts{display:flex;gap:10px;margin:9px 0;font-family:'DM Mono',monospace;font-size:6px;color:var(--muted)}.sync-counts span{display:flex;align-items:center;gap:4px}.sync-counts i{width:5px;height:5px;border-radius:50%;background:#d8aa75}.sync-counts .syncing-dot{background:#8ab7e1}.sync-counts .done-dot{background:#9bdfb6}.sync-items{max-height:142px;overflow:auto}.sync-item{display:grid;grid-template-columns:67px 1fr auto;gap:7px;align-items:center;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)}.queue-status{font-family:'DM Mono',monospace;font-size:6px;text-transform:uppercase;color:#dfb483}.queue-status.done{color:#a7e3b9}.queue-status.syncing{color:#9bc5e7}.sync-item b{font-size:7px}.sync-item>small{font-size:6px;color:var(--muted)}.sync-error{grid-column:2/4;color:#edac8f!important}.empty-sync{display:block;padding:9px 0;color:var(--muted);font-size:7px}
</style>
