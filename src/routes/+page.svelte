<script>
  import { onMount, onDestroy } from 'svelte';
  import GameCanvas from '#lib/components/GameCanvas.svelte';
  import GlassUnderlay from '#lib/components/GlassUnderlay.svelte';
  import VitalRings from '#lib/components/VitalRings.svelte';
  import CompassStrip from '#lib/components/CompassStrip.svelte';
  import ContextButton from '#lib/components/ContextButton.svelte';
  import Hotbar from '#lib/components/Hotbar.svelte';
  import ModuleOrb from '#lib/components/ModuleOrb.svelte';
  import DepthPush from '#lib/components/DepthPush.svelte';
  import DrawerSurvive from '#lib/components/DrawerSurvive.svelte';
  import DrawerCraft from '#lib/components/DrawerCraft.svelte';
  import DrawerVoyage from '#lib/components/DrawerVoyage.svelte';
  import DrawerWildlife from '#lib/components/DrawerWildlife.svelte';
  import DrawerJournal from '#lib/components/DrawerJournal.svelte';
  import GatekeeperDrawer from '#lib/components/GatekeeperDrawer.svelte';
  import DownloadHub from '#lib/components/DownloadHub.svelte';
  import RuntimeInspector from '#lib/components/RuntimeInspector.svelte';
  import { gameState, gameController, performanceState } from '#stores/game';
  import { uiState } from '#stores/ui';
  import { inputState } from '#stores/input';
  import { role } from '#stores/role';
  import { settings } from '#stores/settings';

  let cinematic = true;
  let cinematicTimer;
  let hasMoved = false;
  let stickPointer = null;
  let stickPosition = { x: 0, y: 0 };
  let lookPointer = null;
  let lastLook = { x: 0, y: 0 };
  let touchPointers = new Map();
  let pinchStart = 0;
  let ambientAudio = null;
  let audioEnabled = false;

  function skipCinematic() { cinematic = false; clearTimeout(cinematicTimer); }
  function open(drawer) { uiState.update((state) => ({ ...state, drawer })); }
  function closeToast() { gameState.patch({ toast: null }); }
  function toggleCamera() {
    const firstPerson = !$settings.firstPerson;
    settings.update((value) => ({ ...value, firstPerson }));
    $gameController?.setCameraMode?.(firstPerson ? 'first' : 'third');
  }
  function setLight(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round((event.clientX - rect.left) / rect.width * 100);
    const y = Math.round((event.clientY - rect.top) / rect.height * 100);
    event.currentTarget.style.setProperty('--light-x', `${x}%`);
    event.currentTarget.style.setProperty('--light-y', `${y}%`);
  }
  function setStick(event) {
    if (!stickPointer || event.pointerId !== stickPointer) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.36);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.36);
    const length = Math.hypot(dx, dy);
    const scale = length > 1 ? 1 / length : 1;
    stickPosition = { x: Math.max(-1, Math.min(1, dx * scale)), y: -Math.max(-1, Math.min(1, dy * scale)) };
    $gameController?.setTouchStick?.(stickPosition.x, stickPosition.y);
  }
  function startStick(event) {
    event.preventDefault();
    stickPointer = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setStick(event);
  }
  function endStick(event) {
    if (event.pointerId !== stickPointer) return;
    stickPointer = null;
    stickPosition = { x: 0, y: 0 };
    $gameController?.setTouchStick?.(0, 0);
  }
  function startLook(event) {
    if (event.pointerType !== 'touch') return;
    event.preventDefault();
    lookPointer = event.pointerId;
    lastLook = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveLook(event) {
    if (event.pointerId !== lookPointer) return;
    const dx = event.clientX - lastLook.x;
    const dy = event.clientY - lastLook.y;
    lastLook = { x: event.clientX, y: event.clientY };
    $gameController?.setLookDelta?.(dx, dy);
  }
  function endLook(event) { if (event.pointerId === lookPointer) lookPointer = null; }
  function trackTouchStart(event) {
    for (const touch of event.changedTouches) touchPointers.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
    if (touchPointers.size === 2) {
      const points = [...touchPointers.values()];
      pinchStart = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    }
  }
  function trackTouchMove(event) {
    if (touchPointers.size < 2) return;
    for (const touch of event.changedTouches) if (touchPointers.has(touch.identifier)) touchPointers.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
    const points = [...touchPointers.values()];
    const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    if (pinchStart && Math.abs(distance - pinchStart) > 6) {
      $gameController?.zoom?.(distance > pinchStart ? -0.8 : 0.8);
      pinchStart = distance;
    }
  }
  function trackTouchEnd(event) {
    for (const touch of event.changedTouches) touchPointers.delete(touch.identifier);
    if (touchPointers.size < 2) pinchStart = 0;
  }
  function toggleAudio() {
    if (!ambientAudio) return;
    if (!audioEnabled) { ambientAudio.startAmbient(); audioEnabled = true; settings.update((value) => ({ ...value, muted: false })); }
    else { ambientAudio.setMuted(true); audioEnabled = false; settings.update((value) => ({ ...value, muted: true })); }
  }
  $: if ($inputState.moveX || $inputState.moveY) hasMoved = true;
  $: clockText = `${String(Math.floor($gameState.clock)).padStart(2,'0')}:${String(Math.floor(($gameState.clock % 1) * 60)).padStart(2,'0')}`;
  $: visibleDrawer = $uiState.drawer;
  $: isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  onMount(() => {
    cinematicTimer = setTimeout(() => { cinematic = false; }, 3000);
    const skip = () => skipCinematic();
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    import('#engines/audioEngine.js').then(({ createAudioEngine }) => { ambientAudio = createAudioEngine(); });
    return () => {
      clearTimeout(cinematicTimer);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
      ambientAudio?.stop();
    };
  });
  onDestroy(() => { clearTimeout(cinematicTimer); });
</script>

<svelte:head>
  <title>Castaway Isle — Island Survival</title>
  <meta name="description" content="Wake on an uncharted island. Survive, explore and find your way home." />
</svelte:head>

<main class:loaded={$gameState.gameReady} class="game-world" aria-label="Castaway Isle game" on:mousemove={setLight} on:touchstart|nonpassive={trackTouchStart} on:touchmove|nonpassive={trackTouchMove} on:touchend={trackTouchEnd}>
  <DepthPush active={Boolean($uiState.drawer || $uiState.modal)}>
    <div class="world-stage">
      <GameCanvas />
      <GlassUnderlay />
      <div class="ambient-grain" aria-hidden="true"></div>
      <div class="world-vignette" aria-hidden="true"></div>
      <div class="hud-layer">
        <div class="top-left-hud"><VitalRings vitals={$gameState.vitals} /><div class="day-clock"><b>DAY {$gameState.day}</b><span>{clockText}</span><i>·</i><small>{$gameState.weather.toUpperCase()}</small></div></div>
        <div class="compass-strip"><CompassStrip heading={$gameState.player.heading} discovered={$gameState.discovered} /></div>
        <div class="top-right-hud"><button class="audio-chip" aria-label={audioEnabled ? 'Mute ambient audio' : 'Enable ambient audio'} title={audioEnabled ? 'Mute ambient audio' : 'Enable procedural ambient audio'} on:click={toggleAudio}><span>{audioEnabled?'♫':'♪'}</span><small>{audioEnabled?'SOUND ON':'SOUND OFF'}</small></button><button class="quick-journal" on:click={() => open('journal')} title="Open journal (Tab)">▤</button></div>

        <div class:visible={hasMoved} class="control-hints"><span><b>WASD</b> move</span><span><b>SHIFT</b> sprint</span><span><b>E</b> interact</span><span><b>V</b> camera</span></div>
        <Hotbar />
        <ModuleOrb />
        <ContextButton action={$gameState.activeAction} />
        <button class="camera-toggle" aria-label="Toggle first person view" title="Toggle first-person / third-person (V)" on:click={toggleCamera}>◉</button>

        {#if isTouch}
          <div class="touch-joystick" on:pointerdown={startStick} on:pointermove={setStick} on:pointerup={endStick} on:pointercancel={endStick} on:pointerleave={endStick} role="application" aria-label="Virtual movement joystick"><div class="joystick-ring"><span class="joystick-thumb" style={`--stick-x:${stickPosition.x*27}px;--stick-y:${-stickPosition.y*27}px`}></span></div><small>MOVE</small></div>
          <div class="touch-look" role="application" on:pointerdown={startLook} on:pointermove={moveLook} on:pointerup={endLook} on:pointercancel={endLook} aria-label="Drag to look"></div>
          <div class="touch-legend">DRAG TO LOOK · PINCH TO ZOOM</div>
        {/if}
      </div>
      {#if cinematic}
        <button class="shipwreck-intro" aria-label="Skip opening shipwreck cinematic" on:click={skipCinematic}>
          <span class="intro-wash"></span><span class="intro-stars">✦ <i>·</i> ✧ <i>·</i> ✦</span>
          <span class="wreck-shape"><i></i><b></b><em></em></span>
          <span class="intro-copy"><small>DAY ONE · FIRST LIGHT</small><strong>Cast away.</strong><em>The sea has left you a shore.</em></span>
          <span class="skip-caption">TAP OR PRESS ANY KEY TO SKIP</span>
        </button>
      {/if}
      {#if $gameState.signal?.flash}<div class="sos-flash" aria-label="SOS screen flash fallback">SOS ··· −−− ···</div>{/if}
      {#if $gameState.toast}<div class:warning={$gameState.toast.kind==='warning'} class:success={$gameState.toast.kind==='success'} class="game-toast" role="status"><span>{$gameState.toast.kind==='warning'?'!':$gameState.toast.kind==='success'?'✓':'✦'}</span><p>{$gameState.toast.message}</p><button aria-label="Dismiss message" on:click={() => closeToast()}>×</button></div>{/if}
      <div class="dev-frame" aria-hidden="true"></div>
    </div>
  </DepthPush>

  {#if visibleDrawer === 'survive'}<DrawerSurvive />{:else if visibleDrawer === 'craft'}<DrawerCraft />{:else if visibleDrawer === 'voyage'}<DrawerVoyage />{:else if visibleDrawer === 'wildlife'}<DrawerWildlife />{:else if visibleDrawer === 'journal'}<DrawerJournal />{:else if visibleDrawer === 'gatekeeper'}<GatekeeperDrawer />{:else if visibleDrawer === 'download'}<DownloadHub />{:else if visibleDrawer === 'inspector'}{#if $role==='director'}<RuntimeInspector />{/if}{/if}

  {#if cinematic}<div class="cinematic-tint" aria-hidden="true"></div>{/if}
  {#if $gameState.ending}<div class="ending-scrim"><div class="ending-dialog glass-panel"><span class="ending-spark">✦</span><small class="eyebrow">SURVIVAL STORY · {$gameState.ending==='death'?'HARDCORE RUN':'ENDING'}</small><h1>{$gameState.ending==='signal'?'A signal answered.':$gameState.ending==='death'?'The night won.':'Harbor lights.'}</h1><p>{$gameState.ending==='signal'?'A ship has seen your distress signal. The island will remember you.':$gameState.ending==='death'?'Your Hardcore Pro Sim run has ended. The journal and save export remain available.':'A steady wind carries your raft toward the harbor.'}</p><div><button class="primary-button" on:click={() => { gameState.patch({ ending: null }); open('journal'); }}>{$gameState.ending==='death'?'Review journal':'Keep Exploring'}</button><button class="quiet-button" on:click={() => gameState.patch({ ending: null })}>Stay on the island</button></div></div></div>{/if}
</main>

<style>
  .game-world{position:absolute;inset:0;overflow:hidden;background:#1a383a;isolation:isolate;touch-action:none}.world-stage{position:absolute;inset:0;overflow:hidden;background:#142d31}.hud-layer{position:absolute;inset:0;z-index:10;pointer-events:none}.hud-layer button,.hud-layer .touch-joystick,.hud-layer .touch-look{pointer-events:auto}.ambient-grain{position:absolute;inset:0;z-index:4;pointer-events:none;opacity:.045;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.7'/%3E%3C/svg%3E")}.world-vignette{position:absolute;inset:0;z-index:3;pointer-events:none;background:radial-gradient(ellipse at 50% 47%,transparent 35%,rgba(3,18,20,.18) 78%,rgba(2,14,15,.42) 100%);opacity:.53}
  .top-left-hud{position:absolute;z-index:11;top:75px;left:24px;display:flex;align-items:center;gap:9px}.day-clock{display:flex;align-items:center;gap:7px;color:#f1f3e9;text-shadow:0 1px 7px rgba(0,0,0,.6);font-family:'DM Mono',monospace;font-size:8px}.day-clock b{font-size:7px;letter-spacing:.1em;color:#d1ecdc}.day-clock span{font-size:9px}.day-clock i{font-style:normal;color:rgba(255,255,255,.4)}.day-clock small{font-size:6px;letter-spacing:.11em;color:rgba(239,246,233,.58)}.top-left-hud :global(.vital-group){backdrop-filter:blur(17px);background:rgba(7,22,24,.39)}.compass-strip{position:absolute;left:50%;top:75px;transform:translateX(-50%)}.top-right-hud{position:absolute;top:74px;right:24px;display:flex;gap:7px;align-items:center;pointer-events:auto}.audio-chip,.quick-journal{height:31px;padding:0 10px;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(7,22,24,.38);backdrop-filter:blur(14px);color:#e7f0e8;display:flex;align-items:center;gap:6px;cursor:pointer}.audio-chip span{color:#a6e1c6;font-size:13px}.audio-chip small{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.12em;color:rgba(242,246,237,.58)}.quick-journal{width:31px;justify-content:center;font-size:13px;color:#bfe7d0}.control-hints{position:absolute;left:50%;top:132px;transform:translateX(-50%);display:flex;gap:6px;padding:6px 9px;border-radius:18px;background:rgba(7,22,24,.28);border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(12px);opacity:.72;transition:opacity .8s,transform .8s;pointer-events:none}.control-hints.visible{opacity:0;transform:translate(-50%,-8px)}.control-hints span{font-size:7px;color:rgba(244,246,232,.74);white-space:nowrap}.control-hints b{font-family:'DM Mono',monospace;font-size:6px;color:#f1e4c1;margin-right:3px}.camera-toggle{position:absolute;right:32px;bottom:110px;z-index:13;width:35px;height:35px;border-radius:13px;border:1px solid rgba(255,255,255,.14);background:rgba(7,22,24,.4);backdrop-filter:blur(12px);color:#d7efe0;font-size:14px;cursor:pointer}.touch-joystick,.touch-look{display:none}.touch-legend{display:none}.cinematic-tint{position:absolute;inset:0;z-index:30;pointer-events:none;background:linear-gradient(180deg,rgba(15,22,26,.04),rgba(7,16,18,.2))}.shipwreck-intro{position:absolute;inset:0;z-index:50;width:100%;height:100%;border:0;background:transparent;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:0;cursor:pointer;color:#f5f2e7;text-align:center;animation:cinema-in .4s ease both}.intro-wash{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 52%,rgba(246,190,139,.13),rgba(5,14,17,.22) 60%,rgba(3,12,13,.45));pointer-events:none}.intro-stars{position:absolute;left:50%;top:22%;transform:translateX(-50%);font-size:17px;color:rgba(255,237,199,.72);letter-spacing:24px;text-shadow:0 0 24px rgba(255,203,143,.8)}.intro-stars i{font-size:7px;vertical-align:middle;font-style:normal;opacity:.5}.wreck-shape{position:relative;width:200px;height:106px;margin-top:20px;filter:drop-shadow(0 9px 20px rgba(4,14,16,.4));opacity:.82}.wreck-shape:before{content:"";position:absolute;left:25px;bottom:9px;width:150px;height:31px;background:linear-gradient(180deg,#4b4137,#222c2a);clip-path:polygon(0 0,100% 10%,82% 100%,16% 84%);transform:rotate(-3deg)}.wreck-shape:after{content:"";position:absolute;left:95px;bottom:27px;height:95px;width:3px;background:linear-gradient(#493e33,#251f1b);transform:rotate(12deg);transform-origin:bottom}.wreck-shape i{position:absolute;left:94px;bottom:44px;width:55px;height:54px;background:linear-gradient(135deg,rgba(229,209,175,.72),rgba(140,124,95,.26));clip-path:polygon(0 0,100% 16%,39% 100%,20% 54%);transform:rotate(13deg)}.wreck-shape b{position:absolute;left:61px;bottom:48px;width:32px;height:37px;background:rgba(221,203,171,.32);clip-path:polygon(0 0,100% 24%,70% 100%,16% 50%);transform:rotate(12deg)}.wreck-shape em{position:absolute;left:0;bottom:0;width:100%;height:1px;background:linear-gradient(90deg,transparent,rgba(242,197,156,.7),transparent)}.intro-copy{position:relative;display:flex;flex-direction:column;gap:6px;margin-top:4px}.intro-copy small{font-family:'DM Mono',monospace;font-size:7px;letter-spacing:.28em;color:#ebc99a}.intro-copy strong{font-family:var(--font-display);font-size:clamp(35px,6vw,58px);letter-spacing:-.07em;font-weight:500;text-shadow:0 7px 40px rgba(0,0,0,.4)}.intro-copy em{font-family:Georgia,serif;font-size:12px;color:rgba(245,242,227,.76);font-style:italic;letter-spacing:.025em}.skip-caption{position:absolute;bottom:31px;font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.2em;color:rgba(238,239,226,.55);animation:skip-pulse 1.8s ease infinite}@keyframes skip-pulse{50%{opacity:.25}}@keyframes cinema-in{from{opacity:0}to{opacity:1}}
  .sos-flash{position:absolute;inset:0;z-index:90;display:grid;place-items:center;background:rgba(255,238,189,.92);color:#101719;font-family:'DM Mono',monospace;font-size:25px;letter-spacing:.3em;animation:sos-flash .19s steps(2,end) infinite alternate;pointer-events:none}@keyframes sos-flash{to{opacity:.36}}
  .game-toast{position:absolute;z-index:72;left:50%;bottom:118px;transform:translateX(-50%);display:flex;align-items:center;gap:9px;max-width:min(400px,80vw);padding:10px 13px;border:1px solid rgba(255,255,255,.15);border-radius:14px;background:rgba(7,22,24,.79);backdrop-filter:blur(17px);box-shadow:0 12px 35px rgba(0,0,0,.25);animation:toast-in .22s ease both;pointer-events:auto}.game-toast>span{color:var(--accent);font-size:12px}.game-toast p{font-size:8px;line-height:1.4;margin:0;color:#f1f2e9}.game-toast button{border:0;background:transparent;color:rgba(255,255,255,.52);font-size:16px;cursor:pointer}.game-toast.warning{border-color:rgba(232,164,109,.36)}.game-toast.warning>span{color:#efb37b}.game-toast.success{border-color:rgba(137,224,178,.32)}@keyframes toast-in{from{opacity:0;transform:translate(-50%,7px)}to{opacity:1;transform:translate(-50%,0)}}.ending-scrim{position:absolute;inset:0;z-index:100;display:grid;place-items:center;background:rgba(3,16,18,.42);backdrop-filter:blur(7px)}.ending-dialog{max-width:380px;padding:30px;border-radius:24px;text-align:center}.ending-spark{display:block;font-size:28px;color:var(--accent)}.ending-dialog h1{font-family:var(--font-display);font-size:31px;letter-spacing:-.05em;margin:8px 0}.ending-dialog p{font-size:10px;line-height:1.6;color:var(--muted)}.ending-dialog>div{display:flex;justify-content:center;gap:7px;margin-top:16px}.ending-dialog button{font-size:8px}.dev-frame{position:absolute;inset:0;pointer-events:none;border:1px solid rgba(255,255,255,.02)}
  @media(max-width:740px){.top-left-hud{left:11px;top:65px;gap:5px;align-items:flex-start;flex-direction:column}.day-clock{padding-left:5px;gap:5px}.compass-strip{top:65px}.top-right-hud{right:10px;top:65px}.audio-chip{width:31px;justify-content:center;padding:0}.audio-chip small{display:none}.quick-journal{width:28px;height:28px}.control-hints{top:112px;gap:4px}.control-hints span{font-size:6px}.camera-toggle{right:17px;bottom:151px}.touch-joystick{display:block;position:absolute;left:15px;bottom:87px;width:112px;height:112px;z-index:16;touch-action:none;pointer-events:auto}.joystick-ring{position:absolute;inset:7px;border-radius:50%;background:rgba(4,20,22,.28);border:1px solid rgba(226,255,237,.2);backdrop-filter:blur(5px);box-shadow:inset 0 0 25px rgba(185,238,212,.06)}.joystick-thumb{position:absolute;left:50%;top:50%;width:39px;height:39px;transform:translate(calc(-50% + var(--stick-x)),calc(-50% + var(--stick-y)));border-radius:50%;background:radial-gradient(circle at 30% 25%,rgba(196,255,225,.72),rgba(61,149,125,.67));border:1px solid rgba(217,255,238,.35);box-shadow:0 4px 16px rgba(0,0,0,.24);transition:transform .05s}.touch-joystick small{position:absolute;left:50%;bottom:-3px;transform:translateX(-50%);font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.2em;color:rgba(240,247,236,.5)}.touch-look{display:block;position:absolute;left:46%;right:0;top:94px;bottom:165px;z-index:6;pointer-events:auto;touch-action:none}.touch-legend{display:block;position:absolute;right:21px;bottom:153px;color:rgba(243,246,230,.35);font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.13em;pointer-events:none}.game-toast{bottom:154px}.shipwreck-intro .skip-caption{bottom:20px}}
  :global(.phone-frame) .top-left-hud{top:62px;left:8px}:global(.phone-frame) .touch-joystick{bottom:70px}:global(.phone-frame) .camera-toggle{bottom:131px}:global(.phone-frame) .game-toast{bottom:135px}:global(.phone-frame) .world-stage{border-radius:32px}:global(.phone-frame) .shipwreck-intro{border-radius:32px;overflow:hidden}:global(.phone-frame) .top-right-hud{top:61px;right:8px}
  @media(max-width:500px){.day-clock small,.day-clock i{display:none}.control-hints span:nth-child(4){display:none}.control-hints{left:50%;top:110px}:global(.phone-frame) .intro-copy strong{font-size:44px}.ending-dialog{margin:15px}}
</style>
