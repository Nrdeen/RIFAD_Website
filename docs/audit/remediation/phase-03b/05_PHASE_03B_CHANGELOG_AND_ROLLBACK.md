# Phase 03B — Changelog & rollback

## Code (local only — no commit)

- `server/security/sessionIncident.ts` — allowlist execute targets
- `server/config.ts` — `SESSION_INCIDENT_ISOLATED`, execute user ids; prod hard-off
- `server/security/adminSecurityRoutes.ts` — prod HTTP bulk disabled
- `scripts/pg17-isolated-harness.mjs`, `run-phase03b-rehearsal.mjs`, `seed-synthetic-store-json.mjs`
- Playwright/operator scripts: removed hardcoded port 3002
- Tests: allowlist session incident, store-lock suite

## Rollback

Restore files from `rollback-pre-edit/` or reverse the diff. Stop harness:

`node scripts/pg17-isolated-harness.mjs cleanup`