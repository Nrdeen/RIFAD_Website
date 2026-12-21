# Phase 07A regression manifest

| Script | Role |
|--------|------|
| `run-phase07a-verification.mjs` | Aggregator (harness init, tests, playwright, parity) |
| `run-phase07a-playwright.mjs` | 167-case browser matrix |
| `run-phase07a-parity.mjs` | JSON vs PG workflows |
| `phase07a-breeders-root-cause.mjs` | Evidence capture (optional) |
| Prior `run-phase03c` … `run-phase07` | Unchanged; run with `MIRBAH_PG_ISOLATED_ENV` → fresh 07a env file |