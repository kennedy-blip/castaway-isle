<script>
  import { createEventDispatcher, onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { gameController, gameState, performanceState } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { settings } from '#stores/settings';
  const dispatch = createEventDispatcher();
  let canvas;
  let runtime;
  let portalBridge;
  let vaultStop;
  let failure = '';

  onMount(() => {
    let cancelled = false;
    (async () => {
      try {
        const { restoreGame, startGameVault } = await import('#db/gameVault.js');
        await restoreGame();
        if (cancelled) return;
        vaultStop = startGameVault({ restore: false });
        const { createWorldRenderer } = await import('#engines/renderer.js');
        if (cancelled) { vaultStop?.(); return; }
        runtime = createWorldRenderer(canvas, {
          onAction: (action, value) => {
            if (action === 'journal') uiState.update((state) => ({ ...state, drawer: state.drawer === 'journal' ? null : 'journal' }));
            if (action === 'escape') uiState.update((state) => ({ ...state, drawer: null, modal: null }));
            if (action === 'camera') { settings.update((current) => ({ ...current, firstPerson: Boolean(value) })); gameState.notify('Camera view changed.', 'info'); }
          },
          onStats: (stats) => performanceState.set(stats),
          onFeedback: (feedback) => dispatch('feedback', feedback)
        });
        const { createPortalBridge } = await import('#engines/portalBridge.js');
        if (cancelled) { runtime?.destroy(); return; }
        portalBridge = createPortalBridge({
          windowRef: window,
          documentRef: document,
          onPause: () => get(gameController)?.setPaused?.(true),
          onResume: () => get(gameController)?.setPaused?.(false)
        });
        portalBridge.loadingFinished();
        portalBridge.startGameplay();
      } catch (error) {
        console.error('Unable to start the island renderer', error);
        failure = 'This browser could not start the 3D world. Try a current browser with WebGL enabled.';
      }
    })();
    return () => {
      cancelled = true;
      portalBridge?.destroy();
      runtime?.destroy();
      vaultStop?.();
    };
  });
</script>

<div class="world-layer" aria-label="Live 3D island world">
  <canvas bind:this={canvas} class="world-canvas" aria-label="Castaway Isle 3D game world"></canvas>
  {#if failure}
    <div class="render-error glass-panel"><span class="error-icon">◌</span><p>{failure}</p><button class="soft-button" on:click={() => location.reload()}>Reload world</button></div>
  {/if}
  <div class:ready={$gameState.gameReady} class="loading-wash" aria-hidden="true"><span class="loading-mark">CI</span><span>Finding shore…</span></div>
</div>

<style>
  .world-layer{position:absolute;inset:0;overflow:hidden;background:#18343a}
  .world-canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
  .loading-wash{position:absolute;inset:0;display:grid;place-content:center;gap:10px;background:linear-gradient(145deg,#17373a,#264e4a);color:#d4e9df;font-size:12px;letter-spacing:.15em;text-transform:uppercase;transition:opacity .5s ease;pointer-events:none;z-index:5}
  .loading-wash.ready{opacity:0}
  .loading-mark{font-family:Georgia,serif;font-size:30px;letter-spacing:-.14em;color:#9ad8bf;text-align:center}
  .render-error{position:absolute;z-index:12;top:50%;left:50%;transform:translate(-50%,-50%);max-width:340px;padding:28px;text-align:center;color:#f5f5ed}
  .error-icon{font-size:34px;color:#8cdac4}
  .render-error p{line-height:1.55;color:#d4dfd7}
</style>
