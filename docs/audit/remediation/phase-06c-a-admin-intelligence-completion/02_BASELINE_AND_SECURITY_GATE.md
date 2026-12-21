# Baseline & security gate

- Rollback: `rollback-pre-edit/` (pre-006C-A admin server + UI).
- Fresh PG17 harness → migrate → **121/121** tests (`02_NPM_TEST_WITH_PG17_RAW.txt`).
- Abort criteria: deterministic security regression — **none observed**.