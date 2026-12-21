# Security test results — Phase 03C

Environment: native PostgreSQL 17 isolated harness (`harness-manifest.json`), `postgresql-x64-17` service **Stopped**.

| Suite | Command | Result |
| --- | --- | --- |
| Full unit + integration | `npm test` with harness `mirbah-pg-isolated.env` loaded | **PASS** — 42 tests, 0 skipped |
| Session incident (prefix) | `tests/unit/phase2-auth-security.test.ts` | **PASS** |
| Session incident HTTP (isolated) | `tests/integration/phase2-security.test.ts` | **PASS** |
| Phase 3 Postgres | `tests/integration/phase3-postgres*.test.ts` | **PASS** |
| Store lock (synthetic dirs) | `tests/unit/phase3b-store-lock.test.ts` | **PASS** |

No live session revoke. No production admin execute paths exercised against real users.