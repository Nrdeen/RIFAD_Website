# Legacy vs closure load comparison

| Metric | Legacy 015A harness | Closure harness |
|--------|---------------------|-----------------|
| Cookie | `mirbah.sid` (wrong) | `sid` + CSRF from login |
| Workload | Admin monitoring on seller session | Role-based anonymous / seller / admin |
| Error counting | All non-2xx → error (~**52%**) | Taxonomy: `success`, `expected_auth`, `expected_rate_limit`, unexpected |
| Medium tier c=250 success | ~47% (legacy) | **94.8%** authorized success |
| Unexpected 5xx/404 | Mixed with 403 | **0** on all 12 runs |
| Expected 403 | Counted as failure | RBAC on `admin_commissions` (finance role) — reported separately |

Prior artifact: `../rifad-phase-015a-final-engineering-closure/04_LOAD_PG_MEDIUM_LARGE.json`