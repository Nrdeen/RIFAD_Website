# Phase 07A — Requirement ↔ evidence matrix (does not replace phase-07 docs)

| Ticket § | Requirement | Evidence | Status |
|----------|-------------|----------|--------|
| §3 | Read phase-07 artifacts | `../phase-07/01_*`, `playwright-phase07-results.json` | DONE |
| §4 | P07-001 root cause before fix | `02_P07-001_ROOT_CAUSE_EVIDENCE.json` | PASS |
| §5 | Smallest fix + regression tests | `BreedersAndGuidesView.tsx`, `marketplace.ts`, `phase07a-breeders-rating-default.test.ts` | PASS |
| §6 | 166-case matrix, breeders PASS | `04_PLAYWRIGHT_CASE_MAPPING.md`, `playwright-phase07a-results.json` (167 incl. WS) | PASS |
| §7 | PG17 fresh harness + npm test | `harness-manifest.json`, `05_NPM_TEST_*_RAW.txt` (96/0/0 PG) | PASS (96 tests, +6 vs phase-07 baseline 90) |
| §8 | Expanded parity workflows | `06_PHASE_07A_JSON_PG_PARITY.json` | PASS |
| §9–10 | UI journeys + WS delivery | `07_UI_JOURNEYS.md`, `messaging_ws_two_context_delivery` in Playwright | PASS |
| §11 | Financial 04A + promo split | `11_FINANCIAL_CLOSURE.md` | PASS |
| §12 | Admin/calculator closure | `12_ADMIN_CALCULATOR_CLOSURE.md` | PASS |
| §13 | Layout DOM evidence | `10_LAYOUT_INVESTIGATION.md` | PASS |
| §15 | `run-phase07a-verification.mjs` | `13_VERIFICATION_RESULTS.json` | SEE JSON |