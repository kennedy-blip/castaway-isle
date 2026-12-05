# Launch kit and demo slice

## Public-facing assets in this repository

- `public/castaway-social-preview.jpg` — 1200×630 social preview / landing-page hero art.
- `public/pwa-icon-192.png`, `public/pwa-icon-512.png`, `public/pwa-icon-maskable-512.png`, `public/apple-touch-icon.png`, and `public/manifest.webmanifest` — browser-install icons.
- `src/routes/demo/+page.svelte` — shareable browser-demo landing page; `src/routes/privacy/+page.svelte` — plain-language privacy disclosure draft.
- `docs/PLAY_STORE_ASO.md` — store copy and submission checklist.
- `docs/FTUE_RETENTION_PLAYTEST.md` — first-session goals and five-person observational playtest procedure.

Store screenshots, gameplay footage, trailer, press quotes, logo lockups, and final storefront capsule/banner sizes still need real capture and publisher review. Do not fabricate gameplay screenshots from the social artwork.

## Demo slice definition

The currently playable browser game is the demo. Its opening sequence is the intended vertical slice: skippable shipwreck intro → gather → first useful craft → fire → landmark/mystery clue → first night, followed by the rest of the open island. The Field Guide is optional, no account is needed, and local saves remain on-device. It does **not** hard-stop at ten minutes or lock the player out of the rest of the world; the `/demo` page describes the opening as a first-session path, not a separate time-limited build.

## Suggested launch copy

**One-line pitch**

> Wake on a living island. Build a camp, follow a distant beacon, and decide what the evidence means.

**Short social post**

> Castaway Isle is a free browser-first island survival story. Gather, craft, meet the people who know the shore, and uncover why the beacon went quiet. No account required to begin. Play the demo: https://castaway-isle.vercel.app/demo

Before publication, confirm the production URL, privacy disclosure, actual offline behaviour, cloud configuration, device requirements, credits/licences, store rating, and accessibility copy against the exact release build.

## Launch gates

- Fresh-device demo round: five unassisted first-time players; log first movement/gather/craft/fire/landmark/clue, pauses, and technical failures without coaching.
- Verify `/demo`, `/privacy`, share image, PWA install, back/forward navigation, and local save import/export on desktop and phone.
- Capture actual Android/desktop gameplay, check screenshots and captions, then have a human review all localization and store claims.
- Do not announce a release date, native APK, Steam page, portal placement, cloud feature, or rating until that destination has passed its own review. CI packaging workflows stage artifacts; they do not equal store publication.
