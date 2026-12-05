# Web-game portal readiness

## Implemented foundations

- The main game is responsive to desktop, touch, and smaller viewports; keyboard, gamepad, touch, accessibility preferences, offline local saves, and renderer fallbacks are already part of the game.
- No `X-Frame-Options` header or `frame-ancestors` restriction currently blocks an approved iframe host. Portal operators should still confirm their own embed policy and request any host-specific CSP changes before integration.
- `/demo` is a no-login landing page for the playable browser demo. The core game has no required account, ads, purchases, or portal SDK.
- `portalBridge.js` detects host-injected CrazyGames or Poki SDK objects without loading a third-party script. It reports loading/gameplay start and stop when those optional functions exist, and pauses the fixed-step simulation when the page is hidden. SDK failures never block play.
- No ad-break or rewarded-ad call is implemented. Do not add one before platform approval, UX review, and clear pause/resume behavior.

## Before submitting to a portal

1. Get the portal's current SDK, monetization, privacy, and technical checklist from its publisher dashboard; its requirements and SDK versions can change.
2. Integrate only the SDK/script origin the portal approves. Update the Vercel CSP, privacy text, consent flow, and SDK adapter together; do not load a speculative SDK from the public build.
3. Confirm iframe pointer-lock/fullscreen behavior, audio unlock, keyboard capture, browser back behavior, cookie/storage policy, same-origin API routing, and account OAuth behavior. Cloud/OAuth is optional and should be disabled or hidden where a portal forbids off-site identity flows.
4. Test portal-hosted performance on a low-end Android phone and desktop browser, plus a fresh save, offline state, tab hide/show, lost WebGL context, and controller disconnect.
5. Complete the portal's content rating, ownership, attribution, privacy, and data-sharing disclosures. A successful local build is not portal approval.

No portal account, SDK key, ad integration, submission, or certification has been set up in this repository.
