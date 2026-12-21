# Baseline Failure Postmortem (16 → 0)

Pre-reconciliation log: `_baseline_test_run.txt` (261 total, 245 pass, **16 fail**).  
Post-reconciliation: `17_FINAL_ACCEPTANCE_TEST_RUN.txt` (**266 pass, 0 fail** with isolated PG harness).

| # | Test | Root cause | Fix | Before | After |
|---|------|------------|-----|--------|-------|
| 1 | `integration/phase2-security.test.ts` — phase 2 auth hardening… | Admin login `401`: JSON `findUserByPhone` exact match; seed phone `0593100100` vs login E.164 | `jsonRepository.findUserByPhone` uses `phoneLookupKeys` | `401 !== 200` at `loginAdmin` | PASS (suite green) |
| 2 | `integration/phase2b-security.test.ts` — phase 2b harness… | Same admin phone lookup mismatch on isolated harness | Same lookup-keys fix | `401 !== 200` | PASS |
| 3 | `rifad-013b` — RBAC denies staff:manage… | `adminLogin` `401` (phone normalization) | Lookup-keys fix | `401 !== 200` | PASS |
| 4 | `rifad-013b` — super_admin provision… | `adminLogin` `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 5 | `rifad-013b` — MFA setup + TOTP verify | `adminLogin` `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 6 | `014A-SEC-RBAC-01` read_only cannot POST staff | Super-admin setup login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 7 | `014A-SEC-RBAC-02` super_admin GET roles | Super-admin login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 8 | `014A-SEC-RBAC-03` read_only cannot suspend | Super-admin login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 9 | `014A-SEC-MFA-01` TOTP setup/verify | Synth admin login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 10 | `SEC-COM-01` mark-sold commission | Admin/seller login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 11 | `SEC-COM-02` abusive amount enforcement | Login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 12 | `SEC-COM` partial sale commission | Login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 13 | `SEC-COM` admin commissions list | Admin login `401` | Lookup-keys fix | `401 !== 200` | PASS |
| 14 | `unit/admin-password-policy` — standard min 12 | Owner policy: standard **8**, not 12 | Updated test expectations + removed admin dev-8 exception in `passwordPolicy.ts` | `8 !== 12` | PASS (`standard` min 8 asserted) |
| 15 | `unit/phase2-auth-security` — password 12 chars | Policy alignment to 8 for standard | Updated assertion text to 8-char Arabic message | message mismatch | PASS |
| 16 | `unit/phase3-auth-client-policy` — client /12/ | Client `validatePasswordClient` min 8 | Updated test to expect `/8/` | regex fail | PASS |

**Evidence:** `_post_fix_test_run.txt`, `17_FINAL_ACCEPTANCE_TEST_RUN.txt` (Run A summary: 266/266/0/0/0).