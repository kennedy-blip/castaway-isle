<script>
  export let heading = 0;
  export let discovered = [];
  const ticks = Array.from({ length: 25 }, (_, index) => ({ index, degree: index * 15, major: index % 2 === 0 }));
  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  const landmarks = [
    { id: 'lighthouse', name: 'Lighthouse', marker: 'L', bearing: 318 }, { id: 'lagoon', name: 'Lagoon', marker: 'G', bearing: 91 },
    { id: 'volcano', name: 'Volcano', marker: 'V', bearing: 202 }, { id: 'waterfall', name: 'Waterfall', marker: 'W', bearing: 145 }
  ];
  function offset(degree) { let delta = (degree - heading + 540) % 360 - 180; return delta; }
</script>

<div class="compass-wrap" aria-label={`Compass heading ${Math.round(heading)} degrees`}>
  <div class="bearing"><span>{String(Math.round(heading)).padStart(3, '0')}°</span><i></i></div>
  <div class="compass-window">
    <div class="ticks">
      {#each ticks as tick}
        <div class:major={tick.major} class="tick" style={`left:calc(50% + ${offset(tick.degree) * 1.38}px)`}>
          <span>{cardinals[tick.degree] || (tick.major ? tick.degree : '')}</span>
        </div>
      {/each}
      {#each landmarks as mark}
        {#if discovered.includes(mark.id)}
          <b class="landmark-dot" role="img" aria-label={`${mark.name} landmark`} title={mark.name} style={`left:calc(50% + ${offset(mark.bearing) * 1.38}px)`}>{mark.marker}</b>
        {/if}
      {/each}
    </div>
    <div class="center-notch"></div>
  </div>
  <span class="sun-dot" title="Sunrise marker">☼</span>
</div>

<style>
  .compass-wrap{position:relative;width:min(310px,34vw);height:42px;border-radius:24px;background:rgba(7,22,24,.9);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(16px);overflow:hidden;color:#f2f3e9;box-shadow:0 10px 30px rgba(0,0,0,.12)}
  .compass-window{position:absolute;left:44px;right:35px;top:0;bottom:0;overflow:hidden;mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent)}
  .ticks{position:absolute;inset:0}
  .tick{position:absolute;top:5px;width:28px;height:31px;margin-left:-14px;border-left:1px solid rgba(255,255,255,.22);text-align:center;color:rgba(255,255,255,.82);font-size:8px;transition:left .18s cubic-bezier(.2,.7,.2,1)}
  .tick.major{height:23px;border-color:rgba(255,255,255,.55);color:rgba(245,245,233,.87);font-size:9px;font-weight:700}
  .tick span{position:absolute;top:13px;left:-12px;width:24px}
  .center-notch{position:absolute;left:50%;top:0;width:1px;height:7px;background:#8fe2cc;box-shadow:0 0 8px #8fe2cc}
  .bearing{position:absolute;inset:0 auto 0 0;width:42px;display:grid;place-content:center;text-align:center;background:linear-gradient(90deg,rgba(9,23,25,.92),rgba(9,23,25,.48));font-size:9px;font-weight:700;color:#d4e8df;z-index:2}
  .bearing i{display:block;margin:3px auto 0;width:5px;height:5px;background:#efb67f;transform:rotate(45deg);box-shadow:0 0 8px #efb67f}
  .sun-dot{position:absolute;right:12px;top:10px;color:#f7ca86;font-size:16px;text-shadow:0 0 12px #f7ca86}
  .landmark-dot{position:absolute;top:4px;width:13px;height:13px;margin-left:-6px;display:grid;place-items:center;border-radius:50%;background:var(--accessibility-landmark,#83e4c6);color:#061819;font-family:'DM Mono',monospace;font-size:7px;font-weight:700;line-height:1;box-shadow:0 0 7px var(--accessibility-landmark,#83e4c6);transition:left .18s}
  @media(max-width:620px){.compass-wrap{width:42vw;min-width:148px;height:36px}.tick{top:3px}.tick.major{height:21px}.tick span{top:12px}.sun-dot{top:7px}}
</style>
