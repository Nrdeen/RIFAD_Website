# 24 — Isolated PostgreSQL (§6)

**Harness:** `node scripts/pg17-isolated-harness.mjs start` → loopback **15433**, env in `%TEMP%/mirbah-pg17-*/mirbah-pg-isolated.env` (does **not** use live `data/store.json`).

## CMS evidence (re-run 2026-12-21)

| Check | Result |
|---|---|
| Migration 0019 idempotent | PASS |
| Draft optimistic locking + publish atomic | PASS |
| Schedule single-worker claim | PASS |
| Media + audit persist | PASS |
| S13 restart persistence | PASS |

Log: `evidence/acceptance-closure-cms-pg-20261221.txt`

## Blocker without harness

Without `pg17-isolated-harness` running, **17** integration/unit PG tests fail with `ECONNREFUSED :15433` — **not marked passed** in no-harness runs.

## Note

`scripts/dev-postgres.ts` targets **5432** + `data/postgres` (dev cluster). Acceptance PG proof uses **15433 isolated harness only**, not production/live JSON store.