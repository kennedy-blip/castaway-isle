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
```

The project intentionally contains no TypeScript toolchain. See the in-game Journal for controls, island objectives and system status. Toolchain versions, security overrides and upgrade notes are documented in [`docs/DEPENDENCY_NOTES.md`](docs/DEPENDENCY_NOTES.md).

## Character and world art

The survivor now uses a bundled CC0 skinned character with idle, walk, run and jump clips, blended against human-scale movement speeds; a procedural avatar remains as a fallback. The GLB is bundled for offline play and its upstream license is preserved in `public/models/CASTAWAY-HUMAN-LICENSE.txt`. The engine and asset tradeoffs are recorded in [`docs/REALISM_PIPELINE.md`](docs/REALISM_PIPELINE.md).
