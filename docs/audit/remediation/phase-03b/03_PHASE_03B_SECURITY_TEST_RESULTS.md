# Phase 03B — Security test results

| Suite | Result | Notes |
| --- | --- | --- |
| `npm test` (PG isolated env) | **42 PASS**, 0 SKIP | includes former SKIP `phase3-postgres` dual-instance |
| `phase2-security` | PASS | allowlist execute, prefix-only blocked, WS 4401 on revoke |
| `phase3b-store-lock` | PASS | PR-07 on synthetic dirs |
| `phase2-auth-security` | PASS | allowlist unit tests |
| Session CLI execute guard | PASS | script exits without isolated flag |