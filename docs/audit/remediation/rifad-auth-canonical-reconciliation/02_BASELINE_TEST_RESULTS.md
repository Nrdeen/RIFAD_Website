# Baseline Regression (Pre-Reconciliation)

**Harness:** isolated JSON/PG via `tests/helpers/isolatedMirbahHarness.ts`  
**Command:** `npm test` from `saudiproje-main`

| Metric | Count |
|--------|------:|
| Total | 261 |
| Pass | 245 |
| Fail | 16 |
| Skip | 0 |

**Primary failure themes**

- `401` admin login with Saudi synthetic phone `0593100100` — JSON phone lookup did not bridge E.164 vs legacy `05…` storage.
- Password tests expecting standard min **12** while product policy target is **8** for non-admin.
- Dependent integration tests (SEC-COM, RIFAD-013B/014A) failing on login setup.

Full log: `_baseline_test_run.txt`.