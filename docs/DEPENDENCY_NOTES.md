# Toolchain and dependency notes

- **Node.js:** minimum 22.17.0, required by the current Vite/SvelteKit toolchain.
- **Framework:** SvelteKit 3, Vite 8, and the matching static/Vercel adapters. Project aliases use standard Node package subpath imports (`#lib`, `#engines`, `#stores`, `#db`) rather than removed SvelteKit aliases.
- **Capacitor:** version 8. The app shell stays at `build/index.html`; `build/200.html` is the SPA fallback for the static adapter.
- **Audit:** `npm audit` currently reports no known vulnerabilities. `overrides.tar` keeps transitive tar consumers on 8.1.2 because the current Capacitor CLI and Vercel tracing dependency ranges still select vulnerable tar 7.x. The override was exercised by clean install, both builds, the Capacitor CLI version check, and the engine tests; remove it once upstream ranges allow a patched version without an override.

Recheck these notes after changing major toolchain versions or the tar override.
