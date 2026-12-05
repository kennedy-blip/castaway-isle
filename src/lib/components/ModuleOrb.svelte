<script>
  import { spring } from 'svelte/motion';
  import { uiState } from '#stores/ui';
  let expanded = false;
  const pos0 = spring({ x: 0, y: 0 }, { stiffness: 0.12, damping: 0.55 });
  const pos1 = spring({ x: 0, y: 0 }, { stiffness: 0.12, damping: 0.55 });
  const pos2 = spring({ x: 0, y: 0 }, { stiffness: 0.12, damping: 0.55 });
  const pos3 = spring({ x: 0, y: 0 }, { stiffness: 0.12, damping: 0.55 });
  const pos4 = spring({ x: 0, y: 0 }, { stiffness: 0.12, damping: 0.55 });
  const positions = [pos0, pos1, pos2, pos3, pos4];
  const modules = [
    { id: 'survive', icon: '⌂', label: 'Survive' },
    { id: 'craft', icon: '✦', label: 'Craft' },
    { id: 'voyage', icon: '⛵', label: 'Voyage' },
    { id: 'wildlife', icon: '❋', label: 'Wildlife' },
    { id: 'journal', icon: '▤', label: 'Journal' }
  ];
  $: positionValues = [$pos0, $pos1, $pos2, $pos3, $pos4];
  function toggle() {
    expanded = !expanded;
    modules.forEach((_, index) => {
      const angle = Math.PI * (1.05 + index * 0.225);
      positions[index].set(expanded ? { x: Math.cos(angle) * 88, y: Math.sin(angle) * 88 } : { x: 0, y: 0 });
    });
  }
  function open(id) {
    uiState.update((state) => ({ ...state, drawer: id }));
    expanded = false;
    modules.forEach((_, index) => positions[index].set({ x: 0, y: 0 }));
  }
</script>

<div class:open={expanded} class="orb-dock" aria-label="Game modules">
  <svg class="gooey-svg" aria-hidden="true"><filter id="gooey"><feGaussianBlur in="SourceGraphic" stdDeviation="10" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 21 -9"/></filter></svg>
  <div class="bubble-field">
    {#each modules as module, index}
      {@const pos = positionValues[index]}
      <button class="module-bubble" style={`--x:${pos.x}px;--y:${pos.y}px;--delay:${index * 18}ms`} aria-label={module.label} title={module.label} on:click={() => open(module.id)}>
        <span>{module.icon}</span><small>{module.label}</small>
      </button>
    {/each}
    <button class="module-orb" aria-label={expanded ? 'Close game modules' : 'Open game modules'} on:click={toggle}>
      <span class="orb-glow"></span><span class="orb-mark">{expanded ? '×' : '✦'}</span>
    </button>
  </div>
  <span class="dock-caption">ISLAND</span>
</div>

<style>
  .orb-dock{position:absolute;left:26px;bottom:max(26px,env(safe-area-inset-bottom));width:70px;height:70px;z-index:20;filter:url(#gooey);isolation:isolate}
  .gooey-svg{position:absolute;width:0;height:0}
  .bubble-field{position:absolute;inset:0}
  .module-orb,.module-bubble{position:absolute;left:6px;bottom:6px;width:58px;height:58px;border-radius:50%;border:1px solid rgba(190,255,229,.54);background:radial-gradient(circle at 30% 20%,rgba(163,255,224,.74),rgba(53,151,133,.88) 40%,rgba(20,79,77,.97) 100%);color:#f5fff7;box-shadow:inset 0 1px 12px rgba(255,255,255,.25),0 8px 26px rgba(4,15,17,.36);cursor:pointer;display:grid;place-items:center;transition:filter .2s,transform .24s}
  .module-orb:hover{transform:scale(1.06)}
  .orb-glow{position:absolute;inset:5px;border:1px solid rgba(255,255,255,.22);border-radius:50%;box-shadow:0 0 22px rgba(115,231,192,.48)}
  .orb-mark{position:relative;font-size:26px;color:#e6fff0;text-shadow:0 0 15px rgba(255,255,255,.85)}
  .module-bubble{width:48px;height:48px;left:11px;bottom:11px;opacity:0;pointer-events:none;transform:translate(var(--x),var(--y)) scale(.72);transition:opacity .18s,transform .34s cubic-bezier(.16,1.2,.3,1);transition-delay:var(--delay);filter:none;background:radial-gradient(circle at 32% 24%,rgba(140,234,204,.94),rgba(28,93,89,.97) 75%);border-color:rgba(199,255,235,.52);font-size:17px}
  .module-bubble span{filter:none;line-height:1}
  .module-bubble small{position:absolute;left:50%;top:100%;transform:translate(-50%,4px);white-space:nowrap;background:rgba(5,19,21,.94);border:1px solid rgba(255,255,255,.22);border-radius:9px;padding:4px 7px;font-size:8px;color:#f2f4ea;opacity:0;transition:opacity .15s}
  .module-bubble:hover small{opacity:1}
  .orb-dock.open .module-bubble{opacity:1;pointer-events:auto;transform:translate(var(--x),var(--y)) scale(1)}
  .dock-caption{position:absolute;left:11px;bottom:-19px;padding:4px 7px;border-radius:8px;background:rgba(5,19,21,.9);font-size:7px;font-weight:700;letter-spacing:.18em;color:#f3f8ef;filter:none}
  @media(max-width:620px){.orb-dock{left:12px;bottom:13px;transform:scale(.9);transform-origin:left bottom}.module-bubble small{display:none}}
</style>
