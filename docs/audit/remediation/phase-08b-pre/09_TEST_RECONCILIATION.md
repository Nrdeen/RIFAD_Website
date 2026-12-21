# Test reconciliation

| Run | tests | pass | skip | fail |
|-----|------:|-----:|-----:|-----:|
| JSON / no PG | 101 | 95 | 6 | 0 |
| Fresh PG17 (`harness-manifest.json`) | 102 | 102 | 0 | 0 |

**Δ 101→102:** Postgres-only integration suites run when `STORAGE_BACKEND=postgres` + isolated env loaded.

Raw logs: `artifacts/05_NPM_TEST_WITHOUT_PG_RAW.txt`, `artifacts/05_NPM_TEST_WITH_PG17_RAW.txt`.