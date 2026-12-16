# Castaway Isle cloud saves, scores, and analytics

## Player-facing behavior

- Local IndexedDB saves remain the default and continue to work offline.
- Cloud access is optional and requires a GitHub sign-in. The app does not create anonymous Supabase accounts or enable anonymous signup on the shared Supabase project.
- Cloud saves are private to the authenticated Supabase user. Automatic upload is off by default; players can enable it or make a one-time backup. Restoring a cloud save requires an explicit overwrite confirmation.
- Public score sharing is separately opt-in. Public rows contain only the chosen display name, days, landmark count, ending, and timestamp. They do not expose email, user UUID, save payload, or location.
- Score submissions are rate-limited and bounded by database constraints, but the simulation is client-run. Treat them as community self-reports, not verified competition or prize eligibility.
- Funnel analytics are off by default. After consent and sign-in, the database links allow-listed milestone names, event IDs, event times, and session IDs to the account's internal Supabase user ID for ownership and deletion. This is account-linked/pseudonymous analytics, not anonymous analytics. No email, coordinates, inventory, or free-form save data is sent. Disabling consent stops future delivery; unsent events remain local.

## Supabase setup

The schema is in `supabase/migrations/20261205120000_castaway_cloud.sql`. It creates only `castaway_*` objects and uses row-level security. The intended Castaway project reference must be confirmed before applying the migration or adding Vercel variables. The browser uses the Supabase **publishable** key; never add a `service_role` or secret key to `VITE_*` variables or client code.

Required Vercel build variables:

```text
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

Cloud access is intentionally unconfigured in the current deployment until the Castaway project is confirmed. Do not reuse a project reference from another application. Before enabling the variables, allow only that confirmed project's exact HTTPS origin in the web and desktop `connect-src` CSP; do not use a wildcard for all `supabase.co` projects. Add a `wss:` source only if a confirmed feature actually uses Supabase Realtime. Rebuild and smoke-test sign-in and cloud operations with the intended project before enabling production access.

## Hosted website telemetry

The hosted web build loads the user-configured Home Beacon client for site telemetry. It uses the supplied Home Beacon project ID and Supabase project URL with a publishable key. The web CSP allows the Beacon script origin and only that exact Supabase HTTPS origin. This is separate from Castaway's optional game cloud, public-score, and account-linked milestone features above: it does not add game-cloud build variables, apply the Castaway migration, or enable GitHub sign-in. Desktop and Capacitor builds omit the Beacon client to preserve their offline/native behavior. Keep the Beacon's collection and retention details aligned with the service's own configuration and the public privacy page.

The configured Supabase project must have GitHub OAuth enabled and allow the production callback `https://castaway-isle.vercel.app/?cloud=connected` (plus the exact local development URL if testing OAuth locally). The callback allowlist is additive; do not change the project's shared `site_url` or enable anonymous signups. If the project is shared with unrelated apps, keep all schema names namespaced and avoid changing global auth providers, JWT settings, or email defaults.

The Python `/api/castaway_island` endpoint remains read-only for scores. Supabase RPCs handle score writes under an authenticated identity, explicit client consent, SQL range checks, and a per-user cooldown. The client-reported run is still not authoritative.

## Operations

- Test a new user's sign-in, private backup/restore, opt-in score submission, public leaderboard read, analytics consent on/off, and sign-out in a preview before production.
- Keep backups/export available even if Supabase is unavailable. Cloud errors must never block local save commits or gameplay.
- Do not put emails, device identifiers, precise locations, or raw game saves in the analytics table.
- The signed-in Cloud panel has a **Delete Castaway cloud data** action that removes that account's cloud save, scores, and analytics rows, then turns sync/analytics/score sharing off on the device. This does not delete the GitHub/Supabase login or the local island save; account deletion still requires the Supabase project operator.
