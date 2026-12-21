# Former six skipped integration tests

| Suite | Skip condition |
|-------|----------------|
| phase06cb-admin-closure | `pgAvailable` false |
| phase06d-intelligent-reports | `pgAvailable` false |
| phase07-workflow-parity | missing PGHOST/PGDATABASE |
| phase3-postgres (×2) | `pgAvailable` false |
| site-search-api-correctness | missing PG env |
| sec-ai-phase05a (×3 PG tests) | `pgCfg` unset |

**Fix:** `register-isolated-pg.ts` + manifest-first discovery (`phase-03c/harness-manifest.json`, port **15433**).
