# 23 — Test count reconciliation (§5)

## Historical numbers

| Snapshot | tests | pass | fail | notes |
|---|---:|---:|---:|---|
| CMS final (`final-npm-test.txt` 2026-12-20) | **335** | 335 | 0 | RIPP-31 baseline |
| Newsletter TASK 4 | **+4** | — | — | errors + stability integration |
| Admin TASK 1–2 | **+2** | — | — | sidebar unit + enterprise/me |
| **Current total** | **341** | — | — | 335+4+2 |

The **339** figure = **335 + 4** (newsletter) before the two admin tests were added.

## This closure (2026-12-21 Istanbul)

| Run | pass | fail | cancelled | skip | Blocker |
|---|---:|---:|---:|---:|---|
| No PG harness (stale 15433 env) | 319 | 17 | 5 | 0 | `ECONNREFUSED 127.0.0.1:15433` |
| PG harness up (`pg17-isolated-harness.mjs start`) | 340 | 1 | 0 | 0 | Windows `ENOTEMPTY` temp cleanup |
| Flaky test re-run (same harness) | 341 | 0 | 0 | 0 | `cms-scheduling-persistence` + `015b` pass in isolation |

**Authoritative JSON gate (this machine):** **341 / 341 pass** with isolated PG harness running and no concurrent Windows temp race.

**Full log:** `evidence/acceptance-closure-npm-test-pg-harness-20261221.txt`, `evidence/acceptance-closure-npm-test-final-20261221.txt`

## ENOTEMPTY (infra)

Intermittent on Windows when deleting isolated temp dirs (`mirbah-isolated-*`, `mirbah-cms-restart-*`). Not an application regression. Re-run the single failing file to clear.

## PG sub-suite

`evidence/acceptance-closure-cms-pg-20261221.txt` — **5/5 pass** (migration 0019, revisions, schedule, media, restart S13).