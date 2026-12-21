# Phase 02B — Security test results

Date: Thursday 17 Dec 2026 (Europe/Istanbul). Isolated `DATA_DIR` only; live `data/store.json` fingerprint unchanged.

## Automated (`npm test`)

| Suite | Count | Result |
| --- | ---: | --- |
| Phase 1 unit + integration | 10 | PASS |
| Phase 2 unit + integration | 8 | PASS |
| Original UI/unit (8) | 8 | PASS |
| **Phase 02B new** | 2 | PASS |
| **Total** | **28** | **28 PASS** |

Phase 02B cases:

- `tests/unit/phase2b-harness.test.ts` — live data dir guard
- `tests/integration/phase2b-security.test.ts` — harness boot, admin 403 for buyer, OAuth mock valid/invalid, rate file growth, dual WebSocket, `/data/store.json` not 200, session-incident dry-run

## Static quality

| Command | Exit |
| --- | ---: |
| `npm run typecheck` | 0 |
| `npm run lint` (tsc) | 0 |
| `npm run build` | 0 |

## Playwright (isolated server)

| Script | `node scripts/run-phase02b-playwright.mjs` |
| --- | --- |
| `APP_BASE_URL` | set by harness (not `:3002` hardcoded) |
| Desktop | home, login, register — PASS |
| Mobile (390×844) | home, login, register — PASS |
| Artifacts | `docs/audit/remediation/phase-02b/screenshots/` |

Playwright package: `playwright@^1.65.1` in devDependencies. Install browsers if missing: `npx playwright install chromium`.

## Live data integrity

| Metric | Before work | After work |
| --- | --- | --- |
| `data/store.json` size (bytes) | 124128 | 124128 |
| SHA-256 | `360772A2…25C0D3E` | unchanged |

No session revoke or writes against the original store.