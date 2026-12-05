<script>
  export let title = 'Island Journal';
  export let eyebrow = 'CASTAWAY ISLE';
  export let icon = '⌂';
  export let subtitle = '';
  export let onClose = () => {};
  export let wide = false;
</script>

<div class="drawer-backdrop" on:click={onClose} role="presentation">
  <div class:wide class="glass-drawer drawer" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" on:click|stopPropagation on:keydown|stopPropagation>
    <div class="drawer-topline"></div>
    <header class="drawer-header">
      <div class="drawer-icon">{icon}</div>
      <div class="drawer-heading"><small class="eyebrow">{eyebrow}</small><h2>{title}</h2>{#if subtitle}<p>{subtitle}</p>{/if}</div>
      <button class="drawer-close" aria-label="Close drawer" on:click={onClose}>×</button>
    </header>
    <div class="drawer-content"><slot /></div>
    <footer class="drawer-footer"><span>CASTAWAY ISLE</span><span>DAYLIGHT • {new Date().getFullYear()}</span></footer>
  </div>
</div>

<style>
  .drawer-backdrop{position:absolute;inset:0;z-index:60;display:flex;justify-content:flex-end;align-items:stretch;padding:72px 18px 18px;background:linear-gradient(90deg,rgba(2,14,15,.06),rgba(2,14,15,.2));animation:backdrop-in .25s ease both}
  .drawer{width:min(434px,calc(100vw - 36px));border-radius:25px;display:flex;flex-direction:column;animation:drawer-in .38s cubic-bezier(.2,.75,.15,1) both}
  .drawer.wide{width:min(610px,calc(100vw - 36px))}
  .drawer-topline{position:absolute;top:0;left:24px;right:24px;height:1px;background:linear-gradient(90deg,transparent,rgba(178,255,219,.68),transparent)}
  .drawer-header{position:relative;display:flex;gap:13px;align-items:center;padding:21px 22px 17px;border-bottom:1px solid var(--border);z-index:1}
  .drawer-icon{width:42px;height:42px;border-radius:15px;display:grid;place-items:center;color:var(--accent);background:rgba(117,220,183,.11);border:1px solid rgba(150,245,208,.24);font-size:21px}
  .drawer-heading{min-width:0;flex:1}.drawer-heading h2{font-family:var(--font-display);font-size:19px;letter-spacing:-.045em;margin:4px 0 0;color:var(--ink)}.drawer-heading p{font-size:9px;line-height:1.5;margin:5px 0 0;color:var(--muted)}
  .drawer-close{width:30px;height:30px;border-radius:10px;border:1px solid var(--border);background:rgba(255,255,255,.05);color:var(--muted);font-size:20px;line-height:1;cursor:pointer;transition:.2s}.drawer-close:hover{color:var(--ink);background:rgba(255,255,255,.12);transform:rotate(90deg)}
  .drawer-content{position:relative;z-index:1;padding:17px 22px 18px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(135,208,177,.25) transparent;flex:1}.drawer-content::-webkit-scrollbar{width:5px}.drawer-content::-webkit-scrollbar-thumb{background:rgba(135,208,177,.3);border-radius:8px}
  .drawer-footer{position:relative;z-index:1;display:flex;justify-content:space-between;padding:11px 21px;border-top:1px solid var(--border);font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.14em;color:var(--muted);opacity:.7}
  @keyframes drawer-in{from{opacity:0;transform:translateX(28px) scale(.99)}to{opacity:1;transform:translateX(0) scale(1)}}@keyframes backdrop-in{from{opacity:0}to{opacity:1}}
  @media(max-width:680px){.drawer-backdrop{padding:0;align-items:flex-end;background:rgba(1,12,14,.21)}.drawer,.drawer.wide{width:100%;max-height:82%;border-radius:25px 25px 0 0;animation:drawer-up .34s cubic-bezier(.2,.75,.15,1) both}.drawer-header{padding:16px 18px 14px}.drawer-content{padding:13px 18px 18px}.drawer-footer{padding-bottom:max(10px,env(safe-area-inset-bottom))}@keyframes drawer-up{from{opacity:0;transform:translateY(32px)}to{opacity:1;transform:translateY(0)}}}
</style>
