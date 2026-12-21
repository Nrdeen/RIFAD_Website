# TASK 5 — PG / `.env` integrity (read-only)

**No restore, delete, or modify performed.**

## `.env`

- Path: `saudiproje-main/.env`
- Last modified (machine local, Europe/Istanbul): **2026-12-21 ~13:36**
- Observed keys (names only): `STORAGE_BACKEND=postgres`, `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `DATABASE_URL`, `PG_SSL_MODE`
- This task did **not** edit `.env`.

## `data/postgres`

Embedded Postgres data directory **exists** (consistent with an earlier accidental `dev-postgres.ts` run noted in prior closure docs).

Top-level cluster files present (`PG_VERSION`, `pg_hba.conf`, `postmaster.opts`, WAL under `pg_wal/`).  
Notable local mtimes (Europe/Istanbul): cluster init **~13:36**, `pg_wal` activity **~13:43**, `global` **~14:07** (failed postgres-mode server start during preview restart).

## Preview note

`:3002` relaunched with **process env** `STORAGE_BACKEND=json` only (no `.env` write) because `postgres` on `:5432` reported missing schema tables.

## Verdict

**REVIEW** — owner should confirm whether `data/postgres` and `.env` postgres settings are intended; formal CI proof remains **pg17 isolated harness :15433**.