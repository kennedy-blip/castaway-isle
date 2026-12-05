# Castaway Isle

A browser-first, zero-TypeScript island survival game. The world is built locally from deterministic JavaScript; the playable loop has no backend requirement.

## Run

Requires Node.js 22.17 or newer.

```sh
npm ci
npm run dev
```

Use **WASD** to move, **Shift** to sprint, **Space** to jump/swim, **E** to interact and the mouse to look. On touch screens, drag to look and use the virtual stick.

## Build targets

```sh
npm run build                 # Vercel adapter
npm run build:capacitor       # static Capacitor web bundle
npm run android:sync          # build static assets and sync the native Android project
npm run build:desktop         # static Electron desktop bundle
npm run steam:linux           # Linux x64 SteamPipe staging folder
npm run steam:windows         # run on Windows for a Windows x64 SteamPipe staging folder
```

`android:sync` needs the Android SDK/Gradle environment only for the later APK/AAB build. CI produces a debug APK artifact; a signed release requires the Android keystore secrets described in [`docs/PLAY_STORE_ASO.md`](docs/PLAY_STORE_ASO.md). Steam commands prepare local staging artifacts only; publisher AppID/depot setup and SteamPipe upload are not configured.

Local play and saves work without an account. Supabase-backed cloud saves, public scores, and opt-in account-linked milestone analytics stay disabled until a confirmed Castaway project is configured. See [`docs/CLOUD_AND_ANALYTICS.md`](docs/CLOUD_AND_ANALYTICS.md) and the in-game **Cloud** panel for consent and privacy details.

The project intentionally contains no TypeScript toolchain. See the in-game Journal for controls, island objectives and system status. Toolchain versions, security overrides and upgrade notes are documented in [`docs/DEPENDENCY_NOTES.md`](docs/DEPENDENCY_NOTES.md). Localization setup and current Kiswahili coverage are in [`docs/LOCALIZATION.md`](docs/LOCALIZATION.md).

## Character and world art

The survivor now uses a bundled CC0 skinned character with idle, walk, run and jump clips, blended against human-scale movement speeds; a procedural avatar remains as a fallback. The GLB is bundled for offline play and its upstream license is preserved in `public/models/CASTAWAY-HUMAN-LICENSE.txt`. The engine and asset tradeoffs are recorded in [`docs/REALISM_PIPELINE.md`](docs/REALISM_PIPELINE.md).
