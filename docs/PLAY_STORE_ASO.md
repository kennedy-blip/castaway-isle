# Android store / ASO submission draft

This is a publisher checklist and copy draft, not a submitted listing. Re-check Google Play's current image sizes, target API, data-safety form, age-rating survey, and policy requirements in Play Console on the day of submission.

## Store identity

- **Product:** Castaway Isle
- **Package:** `com.castawayisle.app`
- **Current app version:** 1.1.0
- **Suggested category:** Game · Adventure (confirm the best category in Play Console)
- **Suggested search themes:** island survival, exploration, crafting, survival story, offline adventure
- **Privacy policy URL:** `https://castaway-isle.vercel.app/privacy`
- **Support:** use the project support link from the listing; do not ask users to post account details publicly.

## Copy draft

**Title**

> Castaway Isle

**Short description**

> Survive a living island: gather, craft, explore, and uncover a story.

**Long description**

> Wake on an uncharted shore with one question: what happened to the island's beacon?
>
> Explore a living tropical island, gather what the tide leaves behind, craft tools, build a camp, and meet the people who know its hidden paths. Follow clues through the journal, compare what you find, and choose how your story ends: signal for rescue, or prepare a raft for open water.
>
> **A survival story at your pace**
> - Learn by doing with a skippable opening and optional Field Guide.
> - Gather, craft, tend a fire, find landmarks, and prepare for the first night.
> - Meet island settlers and compare evidence in a layered mystery.
> - Choose a calm, standard, or challenging survival preset.
> - Keep exploring after an ending; both escape routes remain available.
> - Play without an account. Local saves stay on your device; optional cloud features are clearly separate.
>
> **Built for different ways of playing**
> - Captions for dialogue and selected meaningful sound cues.
> - Keyboard/gamepad remapping, touch controls, hold/toggle actions, and adjustable look sensitivity.
> - Mono audio, separate sound levels, scalable text, colour palettes, high contrast, and reduced-motion options.
>
> The browser demo is free to try. No advertising SDK or in-app purchase flow is currently included. Store availability, device support, and ratings may vary.

Have a human copy editor verify character limits, tone, and every factual claim before publishing. Do not promise cross-device cloud sync until the intended Supabase project, OAuth callback, production keys, and end-to-end tests are complete.

## Draft Data safety answers (verify before submission)

- **Account data:** GitHub OAuth is optional. Supabase Auth processes the sign-in identity; Castaway database rows use an internal Supabase user ID. The ID is not shown publicly.
- **Gameplay activity:** milestone analytics are off by default and require explicit consent plus sign-in for the Supabase path. Submitted events are linked to the internal account ID. Local event queues remain on device until a configured receiver is available.
- **User-generated content:** public scores are separately opt-in and publish the chosen display name, day count, landmark count, ending, and timestamp. There is no public chat or free-text posting feature.
- **Game-save data:** a player may manually enable an account-private cloud save; the payload includes gameplay state and saved settings. It is not sent when cloud backup is off.
- **Precise location, contacts, microphone, and camera:** not required for normal play. Optional sensor permissions in the app are separately gated; confirm the final APK's manifest and every store SDK before answering.
- **Deletion:** in-app Cloud settings can delete the Castaway save, score, and milestone rows. Deleting the authentication identity itself still requires the Supabase project operator. Local saves are controlled by the player/device.
- **Ads and purchases:** none are currently integrated. Re-answer if a portal, attribution, ad, crash, or analytics SDK is added.

These are implementation notes, not a completed Play Console declaration. Reconcile them with the final release binary and the project's actual processors/retention settings.

## Art and screenshot checklist

- Reuse `public/pwa-icon-512.png` for the square app icon and `public/castaway-social-preview.jpg` as a social-preview starting point; do not submit either as a gameplay screenshot.
- Capture real, current-device gameplay for shore/gather, crafting/fire, journal/mystery, settler interaction, and accessibility controls. Use the exact store-required screenshot dimensions/aspect ratios from the Play Console upload UI.
- Keep screenshot text legible, device chrome consistent, and claims faithful to the released build. Do not paint fake store buttons, ratings, or inaccessible features into screenshots.
- Include a short trailer only after a real gameplay capture and audio/caption review.
- `android/app/src/main/res` icons and splash art now use the Castaway Isle PWA icon rather than the stock Capacitor graphic.

## Build and signing

- `npm run build:capacitor` creates the static web bundle; `npm run android:sync` copies it into the native project.
- `.github/workflows/android-package.yml` produces a debug APK artifact for CI/preview smoke tests. Debug builds are not Play Store releases.
- A version tag `v*` requires the four `CASTAWAY_ANDROID_*` GitHub secrets for a release keystore, builds a signed APK and AAB, and attaches them to a GitHub Release. Never commit the keystore or passwords.
- The workflow does not publish to Play Console. Store account, listing assets, app-content survey, signing-key backup, review, and staged rollout are publisher actions.
- The Download Hub links to GitHub Releases; until a signed release is actually published, it clearly labels the bootstrap download as a ZIP and not an installer.
