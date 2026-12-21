# Test Integrity Attestation

## Counts

| Metric | Pre-reconciliation baseline | Final acceptance (PG harness) |
|--------|---------------------------:|------------------------------:|
| Total executed | 261 | **266** |
| New tests added | — | **+5** (`tests/unit/phone-e164-auth-policy.test.ts`) |
| Removed tests | **0** | **0** |
| `test.skip` added for green-wash | **0** | **0** |
| Assertions deleted to pass | **0** | **0** |

Method: `rg '^test\(' tests` file inventory; baseline log `_baseline_test_run.txt`; acceptance `17_FINAL_ACCEPTANCE_TEST_RUN.txt`.

## Files with assertion updates (policy alignment only)

| File | Change nature |
|------|----------------|
| `tests/unit/admin-password-policy.test.ts` | Expect standard **8**, admin **12** all envs |
| `tests/unit/phase2-auth-security.test.ts` | Standard min 8 message |
| `tests/unit/phase3-auth-client-policy.test.ts` | Client `/8/` regex |
| `tests/unit/owner-set-password-workflow.test.ts` | Synthetic admin password **12+** chars (was 9) |

No integration security tests were weakened; 13 failing integration cases were fixed by **production** `findUserByPhone` lookup-keys, not by relaxing expectations.

## Skips

JSON-only run (no `register-isolated-pg.ts`): **10 skipped** PG-mandatory cases — documented in `17_FINAL_ACCEPTANCE_TEST_RUN.txt` Run B. These are environmental skips, not deleted coverage.

## Diff method

Compare `_baseline_test_run.txt` failing list (16 IDs) to post-fix full green run; review git-free inventory in `05_CHANGED_FILES.md` test section.