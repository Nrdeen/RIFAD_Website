# MIRBAH-006H-B1 — smoke closure + primary/contingency final (00–18)

| # | Artifact |
|---|----------|
| 00 | This index |
| 01 | `01_B1_EVIDENCE_RECONCILIATION.md` |
| 02 | `02_CUSTOMER_FAILURE_ROOT_CAUSE.md` |
| 03 | `03_ADMIN_503_CLASSIFICATION.md` |
| 04 | `04_CUMULATIVE_POLICY_AND_LEDGER.md` |
| 05 | `05_CUMULATIVE_CASE_RESULTS.json` (runner output) |
| 06 | `06_CUMULATIVE_OUTBOUND_ACCOUNTING.json` (runner output) |
| 07 | `07_REGRESSION_VERIFICATION.md` |
| 08 | `08_CHANGED_FILES_AND_SCOPE.md` |
| 09 | `09_COORDINATOR_SUMMARY_AR.md` (pre-final snapshot) |
| 10 | `10_LEDGER_RECONCILIATION_FULL.md` |
| 11 | `11_CONTINGENCY_ADMIN_35_FLASH_LITE.md` (historical proposal) |
| 12 | `12_PRIMARY_TWO_CASE_FINAL_RERUN.json` |
| 13 | `13_ADMIN_CONTINGENCY_EVALUATION.json` |
| 14 | `14_CONTINGENCY_EVALUATION_METHOD.md` |
| 15 | `15_SHARED_FREE_TIER_QUOTA_PLAN.md` |
| 16 | `16_FINAL_CUMULATIVE_OUTBOUND_LEDGER.json` |
| 17 | `17_SEPARATE_VERDICTS_AND_B2_READINESS.md` |
| 18 | `18_FINAL_COORDINATOR_SUMMARY_AR.md` |
| — | `07_REGRESSION_RESULTS.json` |

Runners: `run-gate-b1-a-smoke-closure.mjs` (B1-A), `run-gate-b1-final-admin-closure.mjs` (B1-FINAL), `run-gate-b1-primary-contingency.mjs` (PRIMARY-FINAL + contingency).  
**Verdict (latest):** primary **PARTIAL 23/24**; admin primary **11/12**; contingency admin **PASS 12/12**; outbound **38**/80. See `18_FINAL_COORDINATOR_SUMMARY_AR.md`.