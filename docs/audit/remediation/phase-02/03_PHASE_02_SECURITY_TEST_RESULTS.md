# Phase 02 — Security test results

Date: Thursday 17 Dec 2026, Europe/Istanbul.  
Command: `npm test` → `tsx --test tests/unit/*.test.ts tests/integration/*.test.ts`

## Summary

| Metric | Value |
| --- | --- |
| Total tests | **26** |
| Pass | **26** |
| Fail | **0** |
| Phase 01 preserved | **18** |
| Phase 02 added | **8** (7 unit + 1 integration) |

## Phase 02 tests

| File | Coverage |
| --- | --- |
| `tests/unit/phase2-auth-security.test.ts` | SEC-ENUM-01 copy, password 12+, rate store sharing + JSON persistence, session incident refs, RBAC policy |
| `tests/integration/phase2-security.test.ts` | register duplicate 202, IDOR PATCH 403, change-password + WS 4401, admin incident dry-run / live block / synthetic execute, rate-limit file exists, Google invalid token |

## Phase 01 regression (STEP 0)

All cases in `tests/unit/phase1-guards.test.ts` and `tests/integration/phase1-security.test.ts` still pass (httpGuard, Vite deny, prod static, probes, CSRF, admin 401/403, IDOR sample).

## Browser smoke (Playwright)

| Item | Result |
| --- | --- |
| Script | `scripts/playwright-mirbah-final-verify.mjs` |
| Outcome | **NOT RUN** — `ECONNREFUSED 127.0.0.1:3002` (no dev server started per scope rules) |

## Quality gates

| Gate | Exit code |
| --- | --- |
| typecheck | 0 |
| lint (tsc only) | 0 |
| test | 0 |
| build | 0 |