<svelte:head>
  <title>Castaway Isle · Free browser demo</title>
  <meta name="description" content="Play Castaway Isle free in your browser. Wake on an uncharted island, gather, craft, make a fire, explore, and find your way home." />
  <meta property="og:title" content="Castaway Isle · Free browser demo" />
  <meta property="og:description" content="No account required. Start on the shore, learn to survive, and uncover the island's story." />
  <meta property="og:url" content="https://castaway-isle.vercel.app/demo" />
  <meta property="og:image" content="https://castaway-isle.vercel.app/castaway-social-preview.jpg" />
  <meta property="og:image:alt" content="A survivor facing the tropical island at dawn." />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Castaway Isle · Free browser demo" />
  <meta name="twitter:description" content="No account required. Start on the shore, learn to survive, and uncover the island's story." />
  <meta name="twitter:image" content="https://castaway-isle.vercel.app/castaway-social-preview.jpg" />
  <meta name="twitter:image:alt" content="A survivor facing the tropical island at dawn." />
  <link rel="canonical" href="https://castaway-isle.vercel.app/demo" />
</svelte:head>

<main class="demo-page">
  <section class="demo-hero" aria-labelledby="demo-title">
    <div class="hero-art" role="img" aria-label="A survivor facing a tropical island at dawn"></div>
    <div class="hero-shade"></div>
    <div class="hero-copy">
      <p class="eyebrow">A FREE, PLAYABLE BROWSER DEMO · NO ACCOUNT REQUIRED</p>
      <h1 id="demo-title">The shore is only<br /><em>the beginning.</em></h1>
      <p class="hero-lede">Wake on a living island. Find water, shape a camp, follow a distant beacon, and decide what the evidence means.</p>
      <div class="hero-actions"><a class="play-button" href="/">Play the demo <span aria-hidden="true">↗</span></a><a class="quiet-button" href="#what-to-expect">What to expect</a></div>
      <p class="offline-note">Saves are local by default. Cloud features are optional; you can play without signing in.</p>
    </div>
    <div class="hero-index"><span>01</span><i></i><span>THE FIRST LIGHT</span></div>
  </section>

  <section id="what-to-expect" class="demo-content">
    <div class="section-intro"><p class="eyebrow">A SMALL SLICE OF A BIGGER ISLAND</p><h2>Ten minutes to make<br />the shore your own.</h2><p>The opening guides you through the survival loop without locking away the rest of the world.</p></div>
    <div class="demo-steps">
      <article><span>01</span><div><h3>Read the shoreline</h3><p>Move, look around, gather a few useful materials, and get comfortable with the controls.</p></div></article>
      <article><span>02</span><div><h3>Make warmth</h3><p>Craft a simple tool and light a fire on dry ground. The Field Guide offers hints, never a timer.</p></div></article>
      <article><span>03</span><div><h3>Follow a clue</h3><p>Find a landmark, meet the island’s people, and compare evidence in your journal.</p></div></article>
      <article><span>04</span><div><h3>Choose your way home</h3><p>Keep exploring, signal for rescue, or prepare a raft. Your save keeps both escape routes open.</p></div></article>
    </div>
  </section>

  <section class="demo-footer">
    <div><p class="eyebrow">PLAY YOUR WAY</p><h2>Accessible from first light.</h2><p>Captions, keyboard/gamepad remapping, mono audio, text scaling, contrast palettes, and reduced-motion controls are available before the opening scene.</p></div>
    <div class="footer-actions"><a class="play-button" href="/">Start the demo <span aria-hidden="true">↗</span></a><a href="/privacy">Privacy details</a><a href="https://github.com/kennedy-blip/castaway-isle" target="_blank" rel="noreferrer">Project updates</a></div>
  </section>
</main>

<style>
  .demo-page{position:absolute;z-index:2;inset:0;overflow-y:auto;padding:64px 0 0;background:#081719;color:#edf2e8;overscroll-behavior:contain}
  .demo-hero{position:relative;display:flex;align-items:center;min-height:min(710px,calc(100dvh - 55px));padding:clamp(40px,8vw,110px) clamp(22px,9vw,132px);overflow:hidden;background:#102729}
  .hero-art,.hero-shade{position:absolute;inset:0}.hero-art{background:url('/castaway-social-preview.jpg') center 53%/cover no-repeat;opacity:.88}.hero-shade{background:linear-gradient(90deg,rgba(5,17,19,.94) 0%,rgba(5,17,19,.79) 34%,rgba(5,17,19,.28) 71%,rgba(5,17,19,.1) 100%),linear-gradient(0deg,#081719 0%,transparent 32%)}
  .hero-copy{position:relative;z-index:1;width:min(580px,100%)}.eyebrow{font:8px 'DM Mono',monospace;letter-spacing:.19em;color:#a5d5bb}.hero-copy h1{font:500 clamp(45px,7.5vw,88px)/.95 var(--font-display);letter-spacing:-.075em;margin:18px 0}.hero-copy h1 em{font-style:normal;color:#9bd9b7}.hero-lede{max-width:430px;font:15px/1.7 Georgia,serif;color:rgba(239,245,235,.8)}.hero-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:25px 0 12px}.play-button,.quiet-button{display:inline-flex;align-items:center;justify-content:center;gap:18px;min-height:46px;padding:0 17px;border:1px solid rgba(166,233,195,.46);border-radius:11px;text-decoration:none;font-size:11px}.play-button{background:rgba(93,182,137,.23);color:#e5f5e7}.play-button span{font-size:16px}.quiet-button{border-color:rgba(220,238,226,.24);color:#dbe6dc}.offline-note{font:8px 'DM Mono',monospace;letter-spacing:.04em;color:rgba(233,244,231,.58)}.hero-index{position:absolute;z-index:1;right:clamp(22px,4vw,55px);bottom:62px;display:flex;align-items:center;gap:10px;font:7px 'DM Mono',monospace;letter-spacing:.18em;color:#dbe8db}.hero-index i{width:42px;height:1px;background:#a8dabc}.hero-index span:first-child{color:#9cdbb8}
  .demo-content{display:grid;grid-template-columns:minmax(220px,.72fr) minmax(320px,1fr);gap:clamp(30px,8vw,110px);padding:clamp(55px,9vw,110px) clamp(22px,9vw,132px);background:linear-gradient(150deg,#0b1c1f,#102728)}.section-intro h2,.demo-footer h2{font:500 clamp(29px,4vw,47px)/1.05 var(--font-display);letter-spacing:-.055em;margin:10px 0}.section-intro>p:last-child,.demo-footer>div:first-child>p:last-child{max-width:38ch;font-size:12px;line-height:1.7;color:#afc0b4}.demo-steps{display:flex;flex-direction:column}.demo-steps article{display:grid;grid-template-columns:42px 1fr;gap:13px;padding:15px 0;border-bottom:1px solid rgba(218,238,220,.12)}.demo-steps article>span{font:8px 'DM Mono',monospace;color:#87d1aa}.demo-steps h3{margin:0 0 5px;font:500 17px var(--font-display)}.demo-steps p{margin:0;color:#9fb2a7;font-size:10px;line-height:1.6}
  .demo-footer{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:38px clamp(22px,9vw,132px) 45px;border-top:1px solid rgba(218,238,220,.1);background:#081719}.demo-footer>div:first-child{max-width:520px}.footer-actions{display:flex;flex-wrap:wrap;align-items:center;gap:11px}.footer-actions>a:not(.play-button){color:#b5d7c2;font-size:9px;text-underline-offset:3px}
  @media(max-width:700px){.demo-page{padding-top:58px}.demo-hero{min-height:calc(100dvh - 58px);padding:54px 22px 95px}.hero-art{background-position:62% center}.hero-shade{background:linear-gradient(90deg,rgba(5,17,19,.89),rgba(5,17,19,.58) 62%,rgba(5,17,19,.22)),linear-gradient(0deg,#081719 0%,transparent 32%)}.hero-copy h1{font-size:clamp(48px,14vw,72px)}.hero-lede{font-size:13px}.demo-content{grid-template-columns:1fr;padding:53px 22px;gap:19px}.demo-footer{align-items:flex-start;flex-direction:column;padding:32px 22px}.hero-index{bottom:36px}}
</style>
