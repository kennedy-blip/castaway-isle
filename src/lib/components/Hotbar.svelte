<script>
  import { gameState } from '#stores/game';
  import { inputState } from '#stores/input';
  import { onMount } from 'svelte';
  const slots = [
    { name: 'Stone axe', icon: '⚒', key: '1', count: 0 },
    { name: 'Spear', icon: '⤴', key: '2', count: 0 },
    { name: 'Torch', icon: '♨', key: '3', count: 0 },
    { name: 'Coconut', icon: '◉', key: '4', count: 0 },
    { name: 'Rope', icon: '⌁', key: '5', count: 0 }
  ];
  let selected = 0;
  let visible = true;
  let hideTimer;
  let touchStartY = null;
  function show() {
    visible = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { visible = false; }, 3300);
  }
  function choose(index) { selected = index; show(); }
  onMount(() => {
    show();
    const unsubscribe = inputState.subscribe((input) => {
      if (input.hotbar !== undefined && input.hotbar !== selected) choose(input.hotbar);
      if (input.moveX || input.moveY) show();
    });
    return () => { unsubscribe(); clearTimeout(hideTimer); };
  });
</script>

<div class:dim={!visible} class="hotbar" aria-label="Quick inventory">
  {#each slots as slot, index}
    <button class:active={selected === index} class="hotbar-slot" aria-label={`${slot.name}, slot ${index + 1}`} on:click={() => choose(index)}>
      <span class="slot-key">{slot.key}</span><span class="slot-icon">{slot.icon}</span><span class="slot-name">{slot.name}</span>
      {#if index === 3 && $gameState.inventory.coconut}<span class="slot-count">{$gameState.inventory.coconut}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .hotbar{position:absolute;left:50%;bottom:max(23px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:7px;padding:7px;border-radius:17px;background:rgba(7,22,24,.5);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(18px);transition:opacity .4s,transform .4s;z-index:10}
  .hotbar.dim{opacity:0;transform:translate(-50%,12px);pointer-events:none}
  .hotbar-slot{position:relative;width:54px;height:57px;padding:5px;border-radius:11px;border:1px solid transparent;background:rgba(255,255,255,.045);color:#f1f3e9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;transition:.18s;cursor:pointer}
  .hotbar-slot:hover{background:rgba(255,255,255,.12);transform:translateY(-2px)}
  .hotbar-slot.active{border-color:rgba(132,230,200,.66);background:rgba(85,186,156,.17);box-shadow:inset 0 0 14px rgba(111,222,190,.1),0 0 15px rgba(111,222,190,.11)}
  .slot-key{position:absolute;top:3px;left:5px;color:rgba(255,255,255,.48);font-size:8px}
  .slot-icon{font-size:18px;color:#c9eddf;line-height:1.05}
  .slot-name{max-width:48px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:7px;letter-spacing:.015em;color:rgba(240,245,236,.63)}
  .slot-count{position:absolute;right:4px;top:3px;color:#9ff0ce;font-size:9px;font-weight:700}
  @media(max-width:560px){.hotbar{gap:4px;padding:5px;bottom:12px}.hotbar-slot{width:46px;height:51px}.slot-name{font-size:6px}}
</style>
