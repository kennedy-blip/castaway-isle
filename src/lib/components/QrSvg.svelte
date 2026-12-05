<script>
  import { onMount } from 'svelte';
  import { qrSvg } from '#engines/qrEncoder.js';
  export let value = '';
  let markup = '';
  let error = '';
  let alive = true;
  $: if (value) makeQr(value);
  async function makeQr(text) {
    try { markup = await qrSvg(text); error = ''; }
    catch (cause) { error = cause.message || 'QR code could not be generated.'; markup = ''; }
  }
  onMount(() => { alive = true; return () => { alive = false; }; });
</script>

{#if markup}<div class="qr-mark" aria-label="QR code for the APK download" role="img">{@html markup}</div>{:else if error}<div class="qr-error">QR unavailable</div>{:else}<div class="qr-loading">◇</div>{/if}

<style>
  .qr-mark{width:154px;height:154px;padding:7px;background:#f3f4e9;border-radius:13px;box-shadow:0 10px 30px rgba(0,0,0,.2)}.qr-mark :global(svg){display:block;width:100%;height:100%;border-radius:5px}.qr-error,.qr-loading{width:154px;height:154px;display:grid;place-items:center;border:1px dashed var(--border);border-radius:13px;color:var(--muted);font-size:10px}
</style>
