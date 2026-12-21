# 29 — Full test results (owner §31)

**Executed:** 2026-12-21 ~17:38 Europe/Istanbul  
**Command:** `npm test` (`tsx --import ./tests/helpers/register-isolated-pg.ts --test tests/unit/*.test.ts tests/integration/*.test.ts`)

## Summary

| Metric | Value |
|--------|-------|
| Tests | **358** |
| Pass | **358** |
| Fail | **0** |
| Suites | 51 |
| Duration | ~80s (this run) |

## Toolchain (same day)

| Command | Result |
|---------|--------|
| `npm run lint` (tsc + eslint) | **PASS** |
| `npm run build` | **PASS** (chunk size advisory only) |

## Raw log

Full stdout/stderr: `evidence/29_FULL_TEST_RESULTS_RAW.txt`

## Highlights

- PG isolated: `cms-postgres.test.ts`, `rifad-owner-financial-pg.test.ts` (0020/0021)
- Seller reports: `rifad-seller-reports-entitlement.test.ts` (3)
- CMS API suite: 16 scenarios JSON + 5 PG
- Newsletter: `rifad-015b-final-e2e-journey.test.ts`

## Known flake

Windows isolated harness temp dir `ENOTEMPTY` — occasional; not observed this run.