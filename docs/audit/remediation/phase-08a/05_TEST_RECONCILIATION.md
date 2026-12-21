# §3 — Test count reconciliation (read-only)

Sources: `../phase-07a/05_NPM_TEST_WITH_PG17_RAW.txt`, `../phase-07a/05_NPM_TEST_WITHOUT_PG_RAW.txt`

| Run | `ℹ tests` | pass | skip | fail | Notes |
|-----|----------:|-----:|-----:|-----:|-------|
| With PG17 (07A fresh harness) | **96** | **96** | 0 | 0 | +6 vs phase-07 baseline 90 |
| Without PG (json/memory) | **95** | **89** | **6** | 0 | Skips are Postgres-only integration tests |

**96 vs 95:** Different **denominators** — PG run executes skipped Postgres suites (+1 test block), adding `phase07-workflow-parity` PG case. Not a contradiction.

**FF/WebKit:** `playwright-phase07a-results.json` — `browser_firefox_launch` / `browser_webkit_launch` **SKIP** (binaries not installed). Chromium-only matrix documented for 08A visuals; cross-browser audit deferred to **08D**.