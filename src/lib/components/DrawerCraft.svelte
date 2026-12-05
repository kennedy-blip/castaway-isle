<script>
  import DrawerShell from './DrawerShell.svelte';
  import { gameState, gameController } from '#stores/game';
  import { settings } from '#stores/settings';
  import { uiState } from '#stores/ui';
  import { RECIPES, RECIPE_CATEGORIES } from '#engines/recipes.js';
  import { canCraft } from '#engines/crafting.js';
  let category = 'all';
  let method = 'bow-drill';
  const resources = ['stick','stone','fiber','palmLeaf','coconut','clay','flint','bamboo','shell','driftwood','resin'];
  const resourceIcons = { stick:'⌁',stone:'◈',fiber:'❋',palmLeaf:'❋',coconut:'◉',clay:'◌',flint:'◆',bamboo:'↟',shell:'◍',driftwood:'⌁',resin:'◉' };
  const buildables = [
    { id:'leanTo', kit:'leanToKit', label:'Lean-to shelter', icon:'⌂' },
    { id:'aframe', kit:'aframeKit', label:'A-frame hut', icon:'△' },
    { id:'platform', kit:'platformKit', label:'Raised platform', icon:'▤' },
    { id:'dryingRack', kit:'dryingRackKit', label:'Drying rack', icon:'╫' },
    { id:'rainCollector', kit:'rainCollector', label:'Rain collector', icon:'⌄' },
    { id:'storageCrate', kit:'storageCrateKit', label:'Storage crate', icon:'▣' },
    { id:'raftFrame', kit:'raftFrameKit', label:'Raft frame', icon:'▦' }
  ];
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  function craft(id) { $gameController?.craft?.(id); }
  function build(id) { $gameController?.build?.(id); }
  function light() { $gameController?.lightFire?.(method); }
  function feed(green = false) { $gameController?.feedFire?.(green); }
  function blow() { $gameController?.blow?.(); }
  function toggleQuickCraft() { settings.update((value) => ({ ...value, fastCraft: !value.fastCraft })); }
  $: recipes = category === 'all' ? RECIPES : RECIPES.filter((recipe) => recipe.category === category);
  $: free = $settings.preset === 'calm' && $settings.fastCraft;
</script>

<DrawerShell title="Craft & build" eyebrow="FIELDWORK · {Object.keys($gameState.inventory).filter((key) => $gameState.inventory[key] > 0).length} MATERIALS" icon="✦" subtitle="Everything is crafted from what you gather. No recipe is a decorative control." onClose={close}>
  <div class="resource-board">
    <div class="section-line"><small class="eyebrow">PACK INVENTORY</small><span class="pack-count">{$gameState.inventory.coconut || 0} coconuts</span></div>
    <div class="resource-grid">
      {#each resources as item}
        <div class:has={$gameState.inventory[item] > 0} class="resource-chip"><span>{resourceIcons[item]}</span><small>{item === 'palmLeaf' ? 'leaf' : item}</small><b>{$gameState.inventory[item] || 0}</b></div>
      {/each}
    </div>
  </div>

  <div class="quick-craft-bar">
    <div><b>Quick-Craft</b><small>Calm Shores simulator · material costs waived only here.</small></div>
    <button class:enabled={free} class="switch" aria-label="Toggle Quick-Craft" on:click={toggleQuickCraft}><i></i></button>
  </div>

  <div class="divider"></div>
  <div class="fire-card">
    <div class="fire-card-head"><div class="fire-symbol" class:burning={$gameState.fire.lit}>♨</div><div><small class="eyebrow">CAMPFIRE</small><strong>{$gameState.fire.lit ? 'Burning' : 'Cold embers'}</strong><small>{Math.max(0, $gameState.fire.fuelKg || 0).toFixed(1)} kg fuel · {$gameState.fire.lit ? `${Math.round($gameState.fire.temperature)}°` : 'Needs ignition'}</small></div><span class:live={$gameState.fire.lit} class="state-pill">{$gameState.fire.lit ? 'LIT' : 'UNLIT'}</span></div>
    <div class="fire-controls"><select bind:value={method} class="mini-select"><option value="bow-drill">Bow-drill friction</option><option value="flint-and-steel">Flint & steel</option><option value="lens">Magnifying lens</option></select><button class="small-action" disabled={$gameState.fire.lit} on:click={light}>Light fire</button></div>
    <div class="fire-controls"><button class="quiet-button" disabled={!$gameState.fire.lit} on:click={() => feed(false)}>＋ Dry fuel</button><button class="quiet-button" disabled={!$gameState.fire.lit} on:click={() => feed(true)}>☁ Green fuel</button><button class="quiet-button" disabled={!$gameState.fire.lit} on:pointerdown={blow}>Blow simulator</button></div>
    <small class="honest-note">Microphone breath input is simulator-ready only until you enable it in the sensor gatekeeper.</small>
  </div>

  <div class="divider"></div>
  <div class="section-line"><div><small class="eyebrow">BLUEPRINTS</small><h3>Choose a recipe</h3></div><span class="recipe-count">{RECIPES.length} recipes</span></div>
  <div class="category-scroll">
    {#each RECIPE_CATEGORIES as item}
      <button class:active={category === item.id} class="category-pill" on:click={() => category = item.id}>{item.label}</button>
    {/each}
  </div>
  <div class="recipe-list">
    {#each recipes as recipe}
      {@const available = canCraft(recipe, $gameState.inventory, free)}
      <article class:available class="recipe-card">
        <div class="recipe-icon">{recipe.icon}</div>
        <div class="recipe-body"><strong>{recipe.name}</strong><small>{recipe.note || recipe.category}</small><div class="cost-list">{#each Object.entries(recipe.cost) as [resource, amount]}<span class:owned={($gameState.inventory[resource] || 0) >= amount}>{resource} ×{amount}</span>{/each}</div></div>
        <button class="craft-button" disabled={!available} on:click={() => craft(recipe.id)}>{available ? 'Craft' : 'Need more'}</button>
      </article>
    {/each}
  </div>

  <div class="divider"></div>
  <div class="section-line"><div><small class="eyebrow">PLACE IN WORLD</small><h3>Ready kits</h3></div></div>
  <div class="build-grid">
    {#each buildables as item}
      <button class:ready={$gameState.inventory[item.kit] > 0 || $settings.preset === 'calm'} class="build-item" disabled={!$gameState.inventory[item.kit] && $settings.preset !== 'calm'} on:click={() => build(item.id)}><span>{item.icon}</span><b>{item.label}</b><small>{$gameState.inventory[item.kit] || 0} kit</small></button>
    {/each}
  </div>
  <p class="section-copy">A structure is placed 3.6 m ahead on snapped, dry ground. Rotate with the mouse wheel when a blueprint is active.</p>
</DrawerShell>

<style>
  .resource-board,.fire-card{padding:12px;border:1px solid var(--border);border-radius:16px;background:rgba(255,255,255,.025)}.section-line{display:flex;align-items:center;justify-content:space-between;gap:10px}.section-line h3{font-size:12px;margin:4px 0 0}.pack-count,.recipe-count{font-family:'DM Mono',monospace;font-size:7px;color:var(--muted)}.resource-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px}.resource-chip{display:flex;align-items:center;gap:5px;padding:6px 7px;border-radius:9px;border:1px solid rgba(255,255,255,.05);background:rgba(255,255,255,.025);color:var(--muted);min-width:0}.resource-chip span{color:#a7cfb3;font-size:12px}.resource-chip small{font-size:7px;overflow:hidden;text-overflow:ellipsis;flex:1}.resource-chip b{font-family:'DM Mono',monospace;font-size:8px}.resource-chip.has{color:var(--ink);border-color:rgba(132,226,185,.22);background:rgba(112,205,169,.08)}.resource-chip.has b{color:var(--accent)}
  .quick-craft-bar{display:flex;justify-content:space-between;align-items:center;margin-top:11px;padding:10px 11px;border-radius:12px;background:rgba(199,167,99,.07);border:1px solid rgba(225,194,129,.13)}.quick-craft-bar>div{display:flex;flex-direction:column;gap:3px}.quick-craft-bar b{font-size:9px}.quick-craft-bar small{font-size:7px;color:var(--muted)}.switch{width:31px;height:17px;padding:2px;border-radius:12px;border:0;background:rgba(255,255,255,.16);cursor:pointer}.switch i{display:block;width:13px;height:13px;border-radius:50%;background:#b9c2bb;transition:transform .18s}.switch.enabled{background:rgba(115,219,184,.42)}.switch.enabled i{transform:translateX(14px);background:#b8f2d6}
  .fire-card-head{display:flex;align-items:center;gap:10px}.fire-symbol{display:grid;place-items:center;width:38px;height:38px;border-radius:13px;background:rgba(242,166,103,.09);color:#dfac7f;font-size:20px}.fire-symbol.burning{background:rgba(245,122,66,.2);color:#ff9e66;text-shadow:0 0 15px #ff6826}.fire-card-head>div:nth-child(2){display:flex;flex:1;flex-direction:column;gap:3px}.fire-card-head strong{font-size:10px}.fire-card-head small:not(.eyebrow){font-size:7px;color:var(--muted)}.state-pill{border-radius:8px;padding:5px 7px;background:rgba(255,255,255,.06);color:var(--muted);font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.1em}.state-pill.live{color:#ffb383;background:rgba(237,126,71,.13)}.fire-controls{display:flex;gap:6px;margin-top:9px}.mini-select{flex:1;min-width:0;padding:7px 8px;border-radius:8px;background:rgba(255,255,255,.06);color:var(--ink);border:1px solid var(--border);font-size:8px}.mini-select option{background:#163032}.small-action{padding:7px 9px;border-radius:8px;border:1px solid rgba(142,226,188,.3);background:rgba(87,184,143,.16);color:var(--ink);font-size:8px;cursor:pointer}.fire-controls .quiet-button{flex:1;padding:7px 5px;font-size:7px}.honest-note{display:block;margin-top:8px;font-size:7px;color:var(--muted);line-height:1.4}
  .category-scroll{display:flex;gap:5px;overflow:auto;margin:10px 0;padding-bottom:2px;scrollbar-width:none}.category-scroll::-webkit-scrollbar{display:none}.category-pill{border:1px solid var(--border);background:rgba(255,255,255,.035);color:var(--muted);border-radius:15px;padding:6px 9px;font-size:7px;white-space:nowrap;cursor:pointer}.category-pill.active{color:var(--accent);border-color:rgba(141,226,192,.38);background:rgba(112,205,169,.1)}.recipe-list{display:flex;flex-direction:column;gap:6px}.recipe-card{display:flex;align-items:center;gap:9px;padding:9px;border:1px solid var(--border);border-radius:13px;background:rgba(255,255,255,.02);opacity:.66}.recipe-card.available{opacity:1}.recipe-icon{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;background:rgba(119,203,167,.08);color:#b2dec7;font-size:16px}.recipe-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.recipe-body strong{font-size:9px}.recipe-body>small{font-size:7px;color:var(--muted);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.cost-list{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px}.cost-list span{font-family:'DM Mono',monospace;font-size:6px;color:#deaa8e;padding:2px 4px;border-radius:4px;background:rgba(201,125,98,.08)}.cost-list span.owned{color:#9fd9b8;background:rgba(91,192,145,.1)}.craft-button{border:1px solid var(--border);border-radius:8px;padding:6px 8px;font-size:7px;background:rgba(255,255,255,.055);color:var(--muted);cursor:pointer;white-space:nowrap}.recipe-card.available .craft-button{background:rgba(100,205,164,.15);border-color:rgba(129,230,189,.3);color:#c6f1d9}.build-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:10px}.build-item{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:68px;padding:8px 5px;border-radius:11px;border:1px solid var(--border);background:rgba(255,255,255,.025);color:var(--muted);cursor:pointer}.build-item span{font-size:15px}.build-item b{font-size:7px;text-align:center}.build-item small{font-family:'DM Mono',monospace;font-size:6px}.build-item.ready{color:var(--ink);border-color:rgba(133,225,185,.28);background:rgba(110,200,157,.08)}.build-item.ready span{color:var(--accent)}.section-copy{font-size:8px;line-height:1.5;color:var(--muted)}
</style>
