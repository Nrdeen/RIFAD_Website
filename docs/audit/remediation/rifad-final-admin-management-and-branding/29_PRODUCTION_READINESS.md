# 29 — Production readiness checklist (§16)

## A — Security & RBAC

| Item | Status |
|---|---|
| Enterprise RBAC deny-by-default routes | READY (013B/014A) |
| CMS granular `cms:*` | READY |
| Owner protection `ownerProtected` | READY |
| No username hardcode in middleware | VERIFIED |

## B — Data & persistence

| Item | Status |
|---|---|
| JSON dev store | LOCAL ONLY |
| PG migrations incl. 0019 CMS | READY (isolated proof) |
| Live store not overwritten by migrations | VERIFIED (0019 creates-only) |

## C — Operations

| Item | Status |
|---|---|
| Mock newsletter transport in dev | DOCUMENTED |
| PG isolated harness for CI | REQUIRES `pg17-isolated-harness` on agents |
| Windows ENOTEMPTY flake | DOCUMENTED (`23_TEST_RECONCILIATION.md`) |

**No production deploy performed** in this closure.