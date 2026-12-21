# Phase 05A — Security test results (additive)

| Case | Result |
| --- | --- |
| Global budget blocks provider | **PASS** |
| Prod Gemini without `AI_GLOBAL_DAILY_PROVIDER_QUOTA` | **PASS** |
| Prod silent mock blocked | **PASS** |
| PG shared guest quota (05 + 05a) | **PASS** with PG17 |
| Prompt injection before provider | **PASS** |
| SafeMarkdown XSS (script / javascript:) | **PASS** |
| Bundle canary / no `AIzaSy` in src+dist | **PASS** (phase 05 test preserved) |
| IDOR conversation | **PASS** |

Command: `npm test` with PG env from `pg17-isolated-harness.mjs write-env`.