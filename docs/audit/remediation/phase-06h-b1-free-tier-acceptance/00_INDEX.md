# MIRBAH-006H-B1 — free-tier real Gemini acceptance

| # | Artifact |
|---|----------|
| 00 | This index |
| 01 | `01_ELIGIBILITY_AND_PREFLIGHT.json` |
| 02 | `02_FREE_TIER_QUOTA_ENFORCED.json` |
| 03 | `03_MODEL_AND_SDK_VERIFICATION.md` |
| 04 | `04_EXECUTION_ORDER_AND_LIMITS.md` |
| 05 | `05_PER_CASE_RESULTS.json` |
| 06 | `06_OUTBOUND_ACCOUNTING.json` |
| 07 | `07_METRICS_SECURITY_FINANCIAL_I18N.json` |
| 08 | `08_DATA_TERMS_AND_PRIVACY.md` |
| 09 | `09_REGRESSION_AND_GUARDS.md` |
| 10 | `10_COORDINATOR_SUMMARY_AR.md` |

Runner: `scripts/run-gate-b1-free-tier-acceptance.mjs` (env via `MIRBAH_B1_ENV_FILE` only — **no `.env` edits**).

**Verdict (this run):** **PARTIAL** — 17/24 PASS; 7 FAIL (503 capacity + empty customer replies).