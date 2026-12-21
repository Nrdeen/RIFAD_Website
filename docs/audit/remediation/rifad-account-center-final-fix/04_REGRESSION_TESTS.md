# TASK 4 — Regression tests

## Suite

```bash
npm test
```

**Result:** **344 tests**, **344 pass** (baseline 341 + 3 new account-center tests).

## New / updated

| File | Purpose |
|------|---------|
| `tests/unit/rifad-account-center-header-vite.test.ts` | fs.deny scope + dropdown shape |
| `tests/integration/rifad-account-center-profile-e2e.test.ts` | Playwright: catalog module 200 + profile DOM |
| `tests/unit/post-login-celebim.test.ts` | Updated expectations for simplified dropdown |

E2E integration skips when preview unreachable; with `:3002` up it runs against live Vite.

## Verdict

**PASS**