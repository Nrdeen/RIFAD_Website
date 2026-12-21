# Phase 07 — Buyer & messaging

- Buyer registered and logged in via REST in matrix run.
- Listing discovered through `GET /api/v1/listings?search=`.
- Conversation created with `POST /api/v1/conversations` (initial message).
- WebSocket: `ws://127.0.0.1:<port>/ws` with session cookie + `Origin` + `Host` — handshake PASS.

Full dual-session UI messaging not automated in Phase 07 (API + WS probe only); defer enriched UI two-context test to Phase 08 if required.