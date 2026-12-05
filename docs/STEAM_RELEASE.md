# Steam / desktop packaging status

## What is implemented

Castaway Isle now has an Electron desktop shell with context isolation, sandboxing, disabled Node integration in the renderer, an internal random-port static server bound to loopback, strict local asset path checks, a restrictive content-security policy, and external-link allowlisting. The static game bundle and its models ship inside the desktop package; it does not depend on the Vercel API or require a Steamworks SDK to start. Desktop builds do not register the PWA service worker. Local saves remain in the desktop Chromium profile; Steam Cloud is not wired.

Build and stage locally:

```sh
npm ci
npm run steam:linux       # Linux x64 unpacked runtime + SteamPipe staging folder
npm run steam:windows     # run on Windows to build its native x64 runtime
```

The `Castaway Isle Desktop / SteamPipe Packages` GitHub workflow builds Linux and Windows staging artifacts on manual dispatch and on version tags. Staging output is under `release/steam/{linux,windows}` and is intentionally git-ignored.

## Publisher-owned work still required

- Create the Steamworks app and platform depots, then replace `SET_STEAMWORKS_APP_ID`, `SET_LINUX_DEPOT_ID`, and `SET_WINDOWS_DEPOT_ID` in copies of the `.vdf.example` templates.
- Review Steam's current graphical-asset, store-page, content-survey, age-rating, and build requirements. No Steam AppID, SDK, publisher credential, store page, achievements, or upload credential is included here.
- Upload staging files with the publisher's SteamPipe/SteamCMD workflow. This repository does not push a build to Steam.
- Test Linux on Steam Deck, Steam Input mappings, suspend/resume, ultrawide/window resizing, offline save recovery, and first launch before setting a live branch. No hardware/store certification has been run.
- Decide whether to integrate Steam Cloud, achievements, overlay, or Steam Input after the app is approved; none is claimed or enabled today.

The desktop shell has no portal or ad SDK and does not embed a service-role key. If a Supabase URL/key is ever added to desktop build variables, review the CSP and OAuth callback flow first; account OAuth is not configured for Electron deep links in this release.
