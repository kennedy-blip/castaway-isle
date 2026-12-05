# Castaway Isle API trust boundary

The public Python endpoint is intentionally read-only. It exposes deterministic seed validation/summary and bounded ecology forecasts; none of those requests grant authority over a player's save.

The browser currently has no authenticated player identity and the survival simulation runs on the client. A client-reported day count, landmark count, ending, or browser-side HMAC therefore cannot prove a score is genuine. The API rejects `sync` and `scoreboard` writes with HTTP 403 (`writes_disabled`) rather than presenting fabricated client claims as a trusted leaderboard. Saves and journals continue to persist in the local IndexedDB vault. Legacy queued scoreboard entries are retired as `local-only` and are not sent over the network.

The API only reflects a matching same-site `Origin` for CORS; it does not use CORS as authentication. Responses are `no-store`, request bodies are capped, inputs are bounded/validated, and errors use a JSON envelope with stable `code` values. The deployed endpoint should not receive a service-role key or any other secret intended to authenticate browser submissions.

The optional Track 8 Supabase community board now accepts a signed-in account and bounds/rate-limits rows through a database RPC with row-level security. That identity proves who submitted a row, not that the client simulation was honest. Scores remain player-reported; do not use them for prizes or claim they are anti-cheat verified. The existing Python endpoint remains read-only. A truly competitive board still needs authoritative server simulation or a replay/event log the server can verify. A secret embedded in JavaScript or the game client is public by definition and is not an acceptable signing key.
