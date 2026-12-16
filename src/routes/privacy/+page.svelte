<svelte:head>
  <title>Privacy · Castaway Isle</title>
  <meta name="description" content="How Castaway Isle handles local saves, optional cloud features, milestone analytics, and Home Beacon website telemetry and feedback." />
  <meta name="robots" content="index,follow" />
  <link rel="canonical" href="https://castaway-isle.vercel.app/privacy" />
  <meta property="og:title" content="Privacy · Castaway Isle" />
  <meta property="og:description" content="How Castaway Isle handles local saves, optional cloud features, milestones, and Home Beacon website telemetry and feedback." />
  <meta property="og:url" content="https://castaway-isle.vercel.app/privacy" />
  <meta property="og:image" content="https://castaway-isle.vercel.app/castaway-social-preview.jpg" />
  <meta property="og:image:alt" content="A survivor facing the tropical island at dawn." />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Privacy · Castaway Isle" />
  <meta name="twitter:description" content="Learn what stays on your device and how cloud features, milestones, and Home Beacon telemetry are handled." />
  <meta name="twitter:image" content="https://castaway-isle.vercel.app/castaway-social-preview.jpg" />
  <meta name="twitter:image:alt" content="A survivor facing the tropical island at dawn." />
</svelte:head>

<main class="policy-page" lang="en">
  <article class="policy-card">
    <p class="eyebrow">CASTAWAY ISLE · PRIVACY</p>
    <h1>Privacy in plain language</h1>
    <p class="lead">The game works without an account. Your island save stays on this device unless you choose a cloud feature.</p>
    <p class="updated">Draft policy · last reviewed 4 December 2026</p>

    <section>
      <h2>What stays on your device</h2>
      <p>The browser stores your island, journal, settings, and local progress in IndexedDB. The game also keeps a bounded local queue of session and milestone events. A save file you export is written only when you choose to download it. Clearing browser storage or uninstalling the app can remove local saves; export a backup first if you want to keep them.</p>
    </section>

    <section>
      <h2>Optional GitHub sign-in and cloud saves</h2>
      <p>If you connect an account, GitHub and the configured Supabase service process sign-in information. Castaway stores the signed-in Supabase user ID with a private cloud save so only that account can read or update it. The game does not use a service-role key in the client. If cloud features are not configured in a build, they are unavailable and local play still works.</p>
    </section>

    <section>
      <h2>Public scores</h2>
      <p>Score sharing is a separate opt-in. A submitted score makes your chosen display name, survival day, landmark count, ending, and submission time visible on the community board. It does not publish your email, account ID, journal, inventory, or save. Scores are player-reported and are not independently verified.</p>
    </section>

    <section>
      <h2>Milestone analytics</h2>
      <p>Analytics are off by default. If you enable them and sign in, the cloud database links allow-listed milestone names, event IDs, times, and session IDs to an internal account ID for ownership and deletion. This is account-linked or pseudonymous analytics, not anonymous analytics. No email, precise location, inventory, journal text, or raw save is sent with these events. If a separate external receiver is configured for a build, it receives only the documented allow-listed event fields and a pseudonymous install ID.</p>
    </section>

    <section>
      <h2>Your choices and deletion</h2>
      <p>You can turn off automatic cloud backup, score sharing, or analytics at any time in Cloud settings. The signed-in Cloud panel can delete your Castaway cloud save, scores, and uploaded milestone rows; this does not delete your local save or GitHub/Supabase login. Deleting the login itself requires the Supabase project operator. You can also sign out; sign-out does not delete existing cloud data.</p>
    </section>

    <section>
      <h2>Service providers and hosting</h2>
      <p>The website is hosted by Vercel. Browser-hosted builds automatically load Home Beacon client v2.2.0 from <code>home-beacon.vercel.app</code> and connect it to the configured Supabase project. On page load, when the tab becomes visible, and every 60 seconds while visible, the client requests public announcement/configuration data and sends a project-level heartbeat. The heartbeat contains the Home Beacon project ID and client version and updates that project's last-seen time; the automatic request payloads do not include a Castaway account ID or game save, inventory, or journal. Dismissed announcement IDs are kept in sessionStorage for that tab session. Review the <a href="https://github.com/kennedy-blip/Home-Beacon/blob/f1facee91f16dfc596b95cd79094f24cf686f85c/public/home-beacon.js" target="_blank" rel="noreferrer">Home Beacon client source (v2.2.0)</a>. This third-party JavaScript runs with page-level privileges.</p>
      <p>The widget displays public announcements and offers a neighborhood panel. If opened, the panel requests directory entries that the Home Beacon owner has marked discoverable; the Castaway project itself is currently not marked discoverable. Visitor feedback is currently enabled. If you choose to send feedback, the form asks for a name or project label (up to 80 characters), a category (idea, issue, or other), and a message (up to 1,200 characters). Home Beacon stores submissions in a private inbox managed by its project owner; deleting the Home Beacon house also deletes its associated feedback. Feedback does not require Castaway sign-in. Do not include sensitive information.</p>
      <p>Home Beacon feedback and heartbeat data are separate from Castaway account sign-in, game saves, public scores, and opt-in milestone analytics, and are not written to Castaway's game-cloud tables. Offline desktop and Capacitor builds omit the Beacon client. Vercel and Supabase may process standard technical request metadata under their own policies. Castaway Isle does not include an advertising SDK, and normal play does not request precise location, microphone, or camera permission.</p>
    </section>

    <section>
      <h2>Contact</h2>
      <p>For a private support channel or account-deletion request, use the <a href="https://github.com/kennedy-blip/castaway-isle/issues" target="_blank" rel="noreferrer">project issue tracker</a> to request a private follow-up. Do not post email addresses, account IDs, or other personal information in a public issue.</p>
    </section>

    <p class="review-note">This is a player-facing draft, not legal advice. Review it against the final hosting region, Supabase project, Google Play Data safety answers, and applicable privacy requirements before public store submission.</p>
    <div class="policy-actions"><a class="primary-link" href="/demo">Back to the demo page</a><a class="quiet-link" href="/">Return to the island</a></div>
  </article>
</main>

<style>
  .policy-page{position:absolute;z-index:2;inset:0;overflow-y:auto;padding:94px 18px 38px;background:radial-gradient(ellipse at 52% 8%,rgba(83,153,131,.19),transparent 46%),linear-gradient(145deg,#102528,#081719 72%);color:#edf1e7;overscroll-behavior:contain}
  .policy-card{width:min(780px,100%);margin:0 auto;padding:clamp(20px,4vw,40px);border:1px solid rgba(218,238,220,.16);border-radius:24px;background:rgba(7,20,22,.83);box-shadow:0 22px 80px rgba(0,0,0,.28)}
  .eyebrow,.updated{font:7px 'DM Mono',monospace;letter-spacing:.14em;color:#a7c9b7}.policy-card h1{font:500 clamp(30px,5vw,46px)/1.05 var(--font-display);letter-spacing:-.055em;margin:9px 0 10px}.lead{font-size:13px;line-height:1.6;color:#c8d8ce;max-width:55ch}.updated{margin:14px 0 27px;letter-spacing:.04em;color:#96a9a0}.policy-card section{padding:17px 0;border-top:1px solid rgba(218,238,220,.1)}.policy-card h2{font:500 18px var(--font-display);margin:0 0 7px;color:#e4ede1}.policy-card section p,.review-note{font-size:12px;line-height:1.7;color:#aebfb6;max-width:76ch}.policy-card a{color:#a8e3c4;text-underline-offset:3px}.review-note{padding:12px 13px;border-left:2px solid rgba(232,177,121,.7);background:rgba(210,158,103,.06);font-size:10px}.policy-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:20px}.primary-link,.quiet-link{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 14px;border:1px solid rgba(140,223,185,.35);border-radius:10px;text-decoration:none}.primary-link{background:rgba(104,198,153,.16);color:#d9f1e0!important}.quiet-link{border-color:rgba(218,238,220,.2);color:#c7d4ca!important}
  @media(max-width:520px){.policy-page{padding:73px 11px 20px}.policy-card{padding:20px 16px;border-radius:17px}.policy-card h1{font-size:32px}.policy-card section p{font-size:11px}}
</style>
