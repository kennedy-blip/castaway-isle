<script>
  import { captionState, clearCaptions } from '#stores/captions';
  import { settings } from '#stores/settings';

  $: if (!$settings.captionsEnabled && $captionState.length) clearCaptions();
</script>

{#if $settings.captionsEnabled && $captionState.length}
  <aside
    class="caption-overlay"
    class:solid={$settings.captionSolidBackground}
    style={`--caption-lines:${$settings.captionLines};--caption-scale:${$settings.captionSize / 100}`}
    role="log"
    aria-label="Captions"
    aria-live="polite"
    aria-relevant="additions text"
  >
    {#each $captionState as caption (caption.id)}
      <div class:dialogue={caption.kind === 'dialogue'} class="caption-entry">
        <span class="caption-speaker">{caption.speaker}</span>
        <p class="caption-copy">{caption.text}</p>
      </div>
    {/each}
  </aside>
{/if}

<style>
  .caption-overlay{position:absolute;z-index:38;left:50%;bottom:177px;display:flex;flex-direction:column;gap:6px;width:min(520px,82vw);max-height:34vh;padding:9px 13px;border:1px solid rgba(255,255,255,.18);border-radius:12px;background:rgba(5,13,15,.9);box-shadow:0 5px 20px rgba(0,0,0,.2);color:#fff;transform:translateX(-50%);pointer-events:none;font-family:'DM Sans',Inter,ui-sans-serif,system-ui,sans-serif;text-align:center}
  .caption-overlay.solid{background:#000;border:2px solid #fff;box-shadow:none}.caption-entry{min-width:0}.caption-entry+.caption-entry{padding-top:5px;border-top:1px solid rgba(255,255,255,.35)}.caption-speaker{display:block;margin-bottom:2px;font-size:calc(9px * var(--caption-scale,1));font-weight:700;letter-spacing:.025em;color:#fff}.caption-copy{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--caption-lines,2);line-clamp:var(--caption-lines,2);overflow:hidden;margin:0;color:#fff;font-size:calc(11px * var(--caption-scale,1));font-weight:500;line-height:1.35;text-transform:none;overflow-wrap:anywhere}
  @media(max-width:740px){.caption-overlay{bottom:220px;width:min(500px,88vw);padding:8px 10px}}
  :global(:root[data-reduced-motion="true"]) .caption-overlay{transition:none}
  :global(:root[data-high-contrast="true"]) .caption-overlay{background:#000;border:2px solid #fff;box-shadow:none}
</style>
