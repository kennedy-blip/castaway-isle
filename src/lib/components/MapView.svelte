<script>
  import { onMount } from 'svelte';
  import { gameState } from '#stores/game';
  import { islandHeightAt } from '#engines/noise.js';
  let canvas;
  let unsubscribe;
  let currentState;
  const extent = 390;
  const marks = [
    { id: 'lighthouse', x: -188, z: -116, icon: '⌂', name: 'Lighthouse ruin' },
    { id: 'volcano', x: 8, z: -5, icon: '▲', name: 'Volcano rim' },
    { id: 'lagoon', x: 103, z: 51, icon: '◉', name: 'Lagoon temple' },
    { id: 'reef', x: -7, z: 261, icon: '⌁', name: 'Shipwreck reef' },
    { id: 'cave', x: 195, z: 74, icon: '◒', name: 'Sea cave' },
    { id: 'waterfall', x: -73, z: -103, icon: '⌇', name: 'Waterfall' },
    { id: 'radio', x: 32, z: -35, icon: '⌁', name: 'Summit radio mast' },
    { id: 'satellite', x: -323, z: 38, icon: '⌂', name: 'Satellite-islet camp' }
  ];
  function draw() {
    if (!canvas || !currentState) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    const sx = width / (extent * 2);
    const sz = height / (extent * 2);
    const px = (x) => width / 2 + x * sx;
    const pz = (z) => height / 2 + z * sz;
    ctx.fillStyle = '#17424a';
    ctx.fillRect(0, 0, width, height);
    const cell = 4;
    for (let x = -extent; x < extent; x += cell) {
      for (let z = -extent; z < extent; z += cell) {
        const elevation = islandHeightAt(x, z, 41041);
        if (elevation <= 0) continue;
        const explored = Math.hypot(x - currentState.player.x, z - currentState.player.z) < 95 || currentState.discovered.some((id) => {
          const mark = marks.find((item) => item.id === id);
          return mark && Math.hypot(x - mark.x, z - mark.z) < 74;
        });
        if (!explored) continue;
        const shade = Math.max(0, Math.min(1, elevation / 90));
        ctx.fillStyle = elevation < 5 ? '#baa875' : elevation < 25 ? `hsl(${108 - shade * 30} 24% ${24 + shade * 12}%)` : `hsl(30 7% ${38 - shade * 11}%)`;
        ctx.fillRect(px(x), pz(z), cell * sx + 0.7, cell * sz + 0.7);
      }
    }
    ctx.strokeStyle = 'rgba(174,234,208,.38)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(px(currentState.player.x), pz(currentState.player.z), 95 * sx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const mark of marks) {
      if (!currentState.discovered.includes(mark.id)) continue;
      ctx.fillStyle = '#aaf0cf';
      ctx.beginPath(); ctx.arc(px(mark.x), pz(mark.z), 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.font = '10px sans-serif'; ctx.fillText(mark.icon, px(mark.x) + 6, pz(mark.z) + 3);
    }
    ctx.save();
    ctx.translate(px(currentState.player.x), pz(currentState.player.z));
    ctx.rotate((currentState.player.heading || 0) * Math.PI / 180);
    ctx.fillStyle = '#f7e3ae';
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 3); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(222,243,231,.65)';
    ctx.font = '8px monospace';
    ctx.fillText('N', width / 2 - 3, 11);
    ctx.strokeStyle = 'rgba(232,249,234,.18)';
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
  }
  onMount(() => {
    unsubscribe = gameState.subscribe((value) => { currentState = value; draw(); });
    return () => unsubscribe?.();
  });
</script>

<canvas bind:this={canvas} width="390" height="390" aria-label="Exploration map with explored locations" on:click={draw}></canvas>

<style>
  canvas{display:block;width:100%;aspect-ratio:1.18/1;border-radius:15px;border:1px solid rgba(255,255,255,.12);background:#17424a;box-shadow:inset 0 0 35px rgba(4,20,24,.4)}
</style>
