<script>
  import { onMount } from 'svelte';
  import { Capacitor, registerPlugin } from '@capacitor/core';
  import { gameState, performanceState } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { sampleOceanSurface } from '#engines/oceanSurface.js';
  import { generateWorldSummary } from '#engines/islandWorldgen.js';
  import { simulateEcology } from '#engines/ecologyMirror.js';
  import { STORE_NAMES } from '#db/schema.js';
  import { getAllStores, storageMode } from '#db/idb.js';
  import SyncQueuePanel from './SyncQueuePanel.svelte';
  import langManifest from '../../../lang-manifest.json';

  const IslandSensor = registerPlugin('IslandSensor');
  const SignalBeacon = registerPlugin('SignalBeacon');
  let benchmarks = [];
  let pythonStatus = 'checking';
  let parity = 'checking';
  let parityHash = '';
  let pluginStatus = 'Web: plugin simulated';
  let queueStores = {};
  let activeTab = 'runtime';
  let running = false;
  let timer;
  let pluginLatency = null;
  let languageRows = [];

  function close() { uiState.update((state) => ({ ...state, drawer: null, modal: null })); }
  function bench(label, callback, iterations = 2000) {
    const start = performance.now();
    let checksum = 0;
    for (let i = 0; i < iterations; i += 1) checksum += Number(callback(i)) || 0;
    const elapsed = performance.now() - start;
    return { label, ms: Number(elapsed.toFixed(3)), iterations, average: Number((elapsed / iterations * 1000).toFixed(3)), checksum: Number(checksum.toFixed(3)) };
  }
  async function runDiagnostics() {
    if (running) return;
    running = true;
    benchmarks = [
      bench('Gerstner surface · 6 components', (i) => sampleOceanSurface((i % 83) - 42, (i % 57) - 28, i * 0.013).height, 1800),
      bench('Island heightfield · warped fBm', (i) => generateWorldSummary(41041 + i, 3).meanHeight, 90),
      bench('Ecology forecast · 5 species', (i) => simulateEcology({ fish: 140 + i, crab: 61, boar: 25, bird: 68, shark: 6 }, 7).fish, 420)
    ];
    const start = performance.now();
    try {
      const response = await fetch('/api/castaway_island', { method: 'GET', cache: 'no-store' });
      pythonStatus = response.ok ? `online · ${Math.round(performance.now() - start)} ms` : `HTTP ${response.status}`;
      if (response.ok) {
        const summaryStart = performance.now();
        const result = await fetch('/api/castaway_island', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'seed/summary', seed: 41041, grid: 24 }) });
        if (!result.ok) throw new Error(`API returned ${result.status}`);
        const remote = await result.json();
        const local = generateWorldSummary(41041, 24);
        parityHash = `${local.hash} / ${remote.hash || 'missing'}`;
        parity = remote.hash === local.hash ? `✔ parity · ${Math.round(performance.now() - summaryStart)} ms` : '✖ hash mismatch';
      } else { parity = 'offline mirror active'; parityHash = generateWorldSummary(41041, 24).hash; }
    } catch (error) {
      pythonStatus = 'offline · JS mirrors active';
      parity = 'offline mirror active';
      parityHash = generateWorldSummary(41041, 24).hash;
    }
    if (Capacitor.isNativePlatform()) {
      const pluginStart = performance.now();
      try {
        const available = await IslandSensor.getCapabilities();
        pluginLatency = Math.round(performance.now() - pluginStart);
        pluginStatus = `Android plugin available · ${pluginLatency} ms · API ${available.apiLevel ?? 'reported'}`;
      } catch { pluginStatus = 'Native app · plugin permission restricted'; }
      try { await SignalBeacon.getCapabilities(); } catch { /* Device torch may be permission restricted. */ }
    } else pluginStatus = 'Web: plugin simulated';
    try { queueStores = await getAllStores(); } catch { queueStores = {}; }
    running = false;
  }
  async function readQueue() { try { queueStores = await getAllStores(); } catch { queueStores = {}; } }
  $: languageRows = Object.entries(langManifest.percentages || {}).map(([name, percent]) => ({ name, percent, lines: langManifest.lines?.[name] || 0 })).sort((a, b) => b.percent - a.percent);
  $: frameBars = Array.from({ length: 14 }, (_, index) => Math.max(4, Math.min(100, 100 - ($performanceState.frameTime || 16.7) * (0.44 + (index % 4) * 0.06))));
  $: queueStoreCount = STORE_NAMES.filter((name) => Array.isArray(queueStores[name])).length;

  onMount(() => {
    runDiagnostics();
    timer = setInterval(readQueue, 4000);
    return () => clearInterval(timer);
  });
</script>

<div class="inspector-scrim" on:click={close} role="presentation">
  <div class="glass-modal inspector" role="dialog" aria-modal="true" aria-label="Polyglot Runtime Inspector" tabindex="-1" on:click|stopPropagation on:keydown|stopPropagation>
    <header class="inspector-header"><div class="inspector-mark">✧</div><div><small class="eyebrow">ISLAND DIRECTOR · LIVE BENCHMARK</small><h2>Polyglot Runtime Inspector</h2><p>Real JavaScript timings, Python API parity, native capability and source composition.</p></div><button class="inspector-close" on:click={close}>×</button></header>
    <nav class="inspector-tabs"><button class:active={activeTab==='runtime'} on:click={() => activeTab='runtime'}>Runtime</button><button class:active={activeTab==='language'} on:click={() => activeTab='language'}>Language mix</button><button class:active={activeTab==='sync'} on:click={() => activeTab='sync'}>Sync queue</button></nav>
    <div class="inspector-body">
      {#if activeTab === 'runtime'}
        <div class="benchmark-head"><div><small class="eyebrow">LIVE ENGINE TIMINGS</small><h3>JavaScript mirror benchmarks</h3></div><button class="run-button" disabled={running} on:click={runDiagnostics}>{running?'Running…':'Run again ↻'}</button></div>
        <div class="benchmark-grid">{#each benchmarks as item}<div class="benchmark-card"><span>{item.label}</span><b>{item.ms}<small> ms</small></b><small>{item.iterations.toLocaleString()} calls · {item.average} µs each</small></div>{/each}</div>
        <div class="parity-row"><span class="api-pulse"></span><div><small>PYTHON 3.12 API</small><b>{pythonStatus}</b></div><div class:passed={parity.startsWith('✔')} class="parity-badge">{parity}</div></div>
        <div class="hash-row"><small>seed 41041 · JS / Python summary hash</small><code>{parityHash || 'Benchmarking…'}</code></div>
        <div class="native-row"><span>⌖</span><div><small>KOTLIN / CAPACITOR</small><b>{pluginStatus}</b></div></div>
        <div class="metrics-section"><div class="metrics-heading"><div><small class="eyebrow">RENDER TELEMETRY</small><h3>Live frame profile</h3></div><div class="fps-readout">{Math.round($performanceState.fps || 0)}<small> FPS</small></div></div><div class="frame-histogram">{#each frameBars as bar,index}<i class:hot={($performanceState.frameTime || 0)>18} style={`height:${bar}%`} title={`frame sample ${index+1}`}></i>{/each}</div><div class="metric-cards"><div><small>FRAME AVG / PEAK</small><b>{($performanceState.frameTime||0).toFixed(2)} / {($performanceState.frameTimePeak||0).toFixed(2)} ms</b></div><div title="Per presented frame; includes world, selective bloom, and fullscreen passes"><small>DRAW CALLS / FRAME</small><b>{$performanceState.drawCalls||0}</b></div><div><small>TRIANGLES / FRAME</small><b>{(($performanceState.triangles||0)/1000).toFixed(1)}k</b></div><div><small>INSTANCED BATCHES</small><b>{$performanceState.instancedMeshes||0} · {$performanceState.batchedInstances||0}</b></div><div><small>GATHERABLES</small><b>{$performanceState.availableResources||0}</b></div><div><small>SETTLERS IN LOD</small><b>{$performanceState.visibleSettlers||0}</b></div><div><small>GPU RESOURCES</small><b>{$performanceState.gpuGeometries||0} geo · {$performanceState.gpuTextures||0} tex</b></div><div><small>CSM SHADOW BUDGET</small><b>{$performanceState.shadowCascades||0} × {$performanceState.shadowMapSize||0}px</b></div><div><small>MSAA · BLOOM</small><b>{$performanceState.postMsaaSamples||0}× · {$performanceState.bloomLevels||0} levels</b></div><div><small>JS HEAP</small><b>{$performanceState.heap?`${($performanceState.heap/1048576).toFixed(0)} MB`:'N/A'}</b></div><div><small>GOVERNOR</small><b>{($performanceState.quality||'balanced').toUpperCase()}</b></div></div></div>
      {:else if activeTab === 'language'}
        <div class="language-heading"><small class="eyebrow">BUILD-TIME SOURCE INVENTORY</small><h3>{langManifest.totalLines?.toLocaleString() || '—'} counted source lines</h3><p>{langManifest.method}</p></div>
        <div class="language-bar">{#each languageRows as row}<i style={`width:${row.percent}%`} class={`lang-${row.name}`} title={`${row.name}: ${row.percent}%`}></i>{/each}</div>
        <div class="language-list">{#each languageRows as row}<div class="language-row"><span class={`lang-dot lang-${row.name}`}></span><b>{row.name}</b><span>{row.lines.toLocaleString()} lines</span><strong>{row.percent}%</strong></div>{/each}</div>
        <div class="ts-assertion"><span>✓</span><div><b>TypeScript assertion · {langManifest.typescript?.percent ?? 0.0}%</b><small>Build-time scan found {langManifest.typescript?.files ?? 0} TypeScript or tsconfig source files.</small></div></div>
        <div class="store-count"><b>IndexedDB schema</b><span>{queueStoreCount}/5 stores opened · {storageMode()}</span><small>{STORE_NAMES.join(' · ')}</small></div>
      {:else}
        <SyncQueuePanel />
        <div class="store-count"><b>Database stores</b><span>{queueStoreCount}/5</span><small>{STORE_NAMES.join(' · ')}</small></div>
      {/if}
    </div>
    <footer class="inspector-footer"><span>Island live · Day {$gameState.day} · {String($gameState.weather).toUpperCase()}</span><span>LANG-MANIFEST · {langManifest.generatedAt?.slice(0,10) || 'build'}</span></footer>
  </div>
</div>

<style>
  .inspector-scrim{position:absolute;z-index:90;inset:0;display:grid;place-items:center;padding:50px 18px;background:rgba(3,15,17,.42);backdrop-filter:blur(3px);animation:scrim-in .18s ease both}.inspector{width:min(760px,100%);max-height:min(82vh,760px);border-radius:25px;display:flex;flex-direction:column}.inspector-header{display:flex;align-items:center;gap:13px;padding:20px 22px 14px;border-bottom:1px solid var(--border)}.inspector-mark{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;color:#d6c68e;background:rgba(193,172,105,.13);font-size:20px}.inspector-header>div:nth-child(2){flex:1}.inspector-header h2{font-family:var(--font-display);font-size:19px;letter-spacing:-.04em;margin:4px 0}.inspector-header p{font-size:8px;color:var(--muted);margin:0}.inspector-close{width:30px;height:30px;border-radius:10px;border:1px solid var(--border);background:rgba(255,255,255,.05);color:var(--muted);font-size:20px;cursor:pointer}.inspector-tabs{display:flex;gap:5px;padding:10px 20px 0}.inspector-tabs button{padding:7px 11px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--muted);font-size:8px;cursor:pointer}.inspector-tabs button.active{border-color:rgba(131,224,184,.22);background:rgba(105,199,157,.1);color:var(--accent)}.inspector-body{padding:15px 22px 19px;overflow:auto;min-height:0}.benchmark-head,.metrics-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}.benchmark-head h3,.metrics-heading h3,.language-heading h3{font-family:var(--font-display);font-size:14px;margin:4px 0}.run-button{border:1px solid var(--border);border-radius:8px;background:rgba(255,255,255,.05);color:var(--ink);font-size:7px;padding:7px 9px;cursor:pointer}.benchmark-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:11px 0}.benchmark-card{display:flex;flex-direction:column;gap:6px;padding:11px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}.benchmark-card>span{font-size:7px;color:var(--muted)}.benchmark-card>b{font-family:var(--font-display);font-size:20px;color:#b6ebca}.benchmark-card b small{font-size:8px;font-weight:400}.benchmark-card>small{font-size:6px;color:var(--muted)}.parity-row{display:flex;align-items:center;gap:9px;padding:10px;border-radius:12px;border:1px solid var(--border);background:rgba(255,255,255,.025)}.api-pulse{width:8px;height:8px;border-radius:50%;background:#9fceac;box-shadow:0 0 10px #9fceac}.parity-row>div:nth-child(2){display:flex;flex-direction:column;gap:4px;flex:1}.parity-row small,.native-row small{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.13em;color:var(--muted)}.parity-row b,.native-row b{font-size:8px}.parity-badge{font-family:'DM Mono',monospace;font-size:7px;color:#d8b27f}.parity-badge.passed{color:#a4e7b8}.hash-row{display:flex;justify-content:space-between;gap:10px;margin:7px 0;padding:8px 10px;border-radius:9px;background:rgba(0,0,0,.12)}.hash-row small{font-size:6px;color:var(--muted)}.hash-row code{max-width:55%;word-break:break-all;color:#a5d8b8;font-size:6px}.native-row{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:10px;background:rgba(107,154,202,.08);border:1px solid rgba(135,180,226,.14)}.native-row>span{font-size:16px;color:#b2d3ef}.native-row>div{display:flex;flex-direction:column;gap:4px}.metrics-section{margin-top:14px;padding:12px;border:1px solid var(--border);border-radius:13px;background:rgba(255,255,255,.02)}.fps-readout{font-family:var(--font-display);font-size:19px;color:#a9e3bd}.fps-readout small{font-family:'DM Mono',monospace;font-size:6px;color:var(--muted)}.frame-histogram{display:flex;align-items:flex-end;gap:4px;height:45px;margin:10px 0;padding:5px 6px;border-radius:8px;background:rgba(0,0,0,.16)}.frame-histogram i{flex:1;border-radius:3px 3px 0 0;background:linear-gradient(180deg,#97d9b3,#438f83);opacity:.78}.frame-histogram i.hot{background:linear-gradient(180deg,#f0af78,#b95c4f)}.metric-cards{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.metric-cards div{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid var(--border);border-radius:9px}.metric-cards small{font-family:'DM Mono',monospace;font-size:5px;color:var(--muted);letter-spacing:.1em}.metric-cards b{font-size:8px}.language-heading p{font-size:7px;color:var(--muted);line-height:1.5}.language-bar{display:flex;height:12px;overflow:hidden;border-radius:10px;background:rgba(255,255,255,.06);margin:16px 0 10px}.language-bar i{min-width:1px}.lang-svelte{background:#f38a5e}.lang-javascript{background:#e3cc77}.lang-python{background:#73b897}.lang-kotlin{background:#9c8ce2}.lang-glsl{background:#59cbd1}.lang-css{background:#83a9d5}.language-list{display:flex;flex-direction:column;gap:4px}.language-row{display:grid;grid-template-columns:9px 1fr 100px 45px;gap:8px;align-items:center;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,.025)}.language-row>span:first-child{width:7px;height:7px;border-radius:50%}.language-row b{font-size:8px;text-transform:capitalize}.language-row span:nth-child(3){font-size:7px;color:var(--muted)}.language-row strong{text-align:right;font-family:'DM Mono',monospace;font-size:7px}.ts-assertion{display:flex;gap:9px;align-items:center;margin:12px 0;padding:10px;border-radius:10px;background:rgba(91,198,143,.1);border:1px solid rgba(131,222,176,.19);color:#b1edc5}.ts-assertion>span{font-size:16px}.ts-assertion div{display:flex;flex-direction:column;gap:4px}.ts-assertion b{font-size:8px}.ts-assertion small{font-size:6px;color:var(--muted)}.store-count{display:flex;align-items:center;justify-content:space-between;gap:9px;padding:9px 10px;border-radius:10px;border:1px solid var(--border);background:rgba(255,255,255,.025);margin-top:9px}.store-count b{font-size:8px}.store-count span{font-size:7px;color:var(--accent)}.store-count small{font-size:6px;color:var(--muted)}.inspector-footer{display:flex;justify-content:space-between;padding:10px 20px;border-top:1px solid var(--border);font-family:'DM Mono',monospace;font-size:6px;color:var(--muted);letter-spacing:.08em}.inspector-footer span:first-child{color:#b4dbc4}@keyframes scrim-in{from{opacity:0}to{opacity:1}}
  @media(max-width:700px){.inspector-scrim{padding:10px}.inspector{max-height:94vh;border-radius:20px}.inspector-header{padding:14px}.inspector-body{padding:12px}.benchmark-grid{grid-template-columns:1fr}.benchmark-card{display:grid;grid-template-columns:1fr auto}.benchmark-card>small{grid-column:1/3}.inspector-footer{font-size:5px;padding:8px}.metric-cards{grid-template-columns:repeat(2,1fr)}}
</style>
