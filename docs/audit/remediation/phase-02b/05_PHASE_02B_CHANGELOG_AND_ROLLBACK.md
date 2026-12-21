# Phase 02B — Changelog and rollback

Rollback bundle (pre-02B copies): `C:\Users\nrdan\Desktop\mirbah-phase2b-rollback-20261217`

## Code changes

| Area | Change |
| --- | --- |
| Harness | `tests/helpers/isolatedMirbahHarness.ts`, `boot-isolated-server.ts` |
| Registration UI | `registerWithStatus` — 201 vs 202 in `src/lib/api.ts`, `App.tsx` |
| Change password UI | `api.changePassword` + settings form in `DashboardView.tsx` |
| Session incident | Id-prefix execute targets; `SESSION_INCIDENT_EXECUTE`; CLI `scripts/session-incident-cli.mjs` |
| Playwright | `scripts/playwright-phase02b-smoke.mjs`, `run-phase02b-playwright.mjs`; fixed WS URL in `playwright-mirbah-final-verify.mjs` |
| Tests | `phase2b-security.test.ts`, `phase2b-harness.test.ts`; phase 2 incident seed via `usr_synth_*` |

## Restore

1. Stop any isolated test servers you started.
2. Copy files from `mirbah-phase2b-rollback-20261217` back into `saudiproje-main` preserving paths.
3. Run `npm test` (expect 26/26 if rolling back tests only; 28/28 with 02B tests present).

No git push/deploy was performed in 02B per user restrictions.