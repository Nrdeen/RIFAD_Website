# Phase 03A — Database script safety review (read-only)

**Ticket:** MIRBAH-004A  
**Project:** `C:\Users\nrdan\Desktop\saudiproje-main`  
**Scope:** Static review only — **no scripts executed** in 03A.

## User constraint mapping

| Constraint | Scripts affected |
| --- | --- |
| No `npm run db:up` | `scripts/dev-postgres.ts` via `package.json` `"db:up"` |
| No migrations / no DB mutation | `run-drizzle-migrate.ts --apply`, `migrate-json-to-pg.ts` (non–dry-run) |
| Do not modify `.env` or `data/` | `dev-postgres.ts` (writes `.env`, creates `data/postgres`) |
| No live data import | `migrate-json-to-pg.ts` default `--json-path data/store.json` |
| No secrets in reports | All scripts load env; discovery prints host/db/user only |
| No deletes | `migrate-json-to-pg --truncate`, `oci-restore.sh --clean` |

## `package.json` database-related entry points

| npm script | Underlying | 03A safety |
| --- | --- | --- |
| `db:up` | `tsx scripts/dev-postgres.ts` | **BLOCKED** — starts embedded cluster, may create `data/postgres`, **overwrites/creates `.env`** with `PGPASSWORD` / `DATABASE_URL`, binds **5432**, blocks until killed |
| `test` | includes `tests/integration/phase3-postgres.test.ts` | **CONDITIONAL** — skips if no PG env; if PG env points at live/disposable DB, rate-limit test **writes/deletes** bucket keys |
| `dev` / `start` | `server.ts` / `start-production.ts` | Out of 03A DB scope; `start` enforces prod postgres gate |

No dedicated npm script for migrate/verify; operators invoke `npx tsx scripts/...` directly.

## `scripts/postgres-discovery.ts`

**Purpose:** Probe configured PostgreSQL (from env after `loadEnvForEntryPoint`), check listings/split tables via `probePostgresPool`.

| Aspect | Assessment |
| --- | --- |
| Live JSON / store | Read-only (no file writes) |
| PostgreSQL | **Read-only SELECT/probe**; opens pool and closes |
| Credentials in stdout | Prints `host`, `port`, `database`, `user` — **not** password |
| 03A | Safe **only** if env file used is **isolated test config**, not production `.env` |

## `scripts/run-drizzle-migrate.ts`

| Mode | Behavior | 03A |
| --- | --- | --- |
| `--dry-run` (default) | Logs migrations folder; **no DB connection** | **Safe** for planning |
| `--apply` | Runs `drizzle-orm` migrator — **DDL on target DB** | **BLOCKED** in 03A |

## `scripts/migrate-json-to-pg.ts`

Documented safety (code-backed):

- Never modifies source `store.json`.
- Refuses non-empty PG tables without `--truncate`.
- `--dry-run`: transaction rolled back (`DryRunRollbackSignal`).
- `--preflight-only`: JSON parse/counts only, **no PG connection**.
- `--truncate`: **destructive** on PostgreSQL only.

| Flag | 03A |
| --- | --- |
| `--preflight-only` + synthetic JSON copy | **Safe** (next phase) |
| `--dry-run` on disposable DB | **Safe** on isolated DB only |
| default path `data/store.json` | **BLOCKED** for 03A / Phase 04 until approval |
| `--truncate` | **BLOCKED** without explicit operator sign-off |

## `scripts/verify-pg-migration.ts`

- Read-only on JSON snapshot path.
- On PG: `COUNT(*)` and integrity queries — **read-only** if DB already populated.
- **Blocked** in 03A if it would require connecting to an unintended instance (use isolated env only in next phase).

## `scripts/data-integrity-manifest.mjs`

- Read-only hashes for core JSON files under `DATA_DIR`.
- **Safe** for 03A (used to produce baseline JSON).

## Backup / restore

| Script | Environment | 03A |
| --- | --- | --- |
| `scripts/oci-backup.sh` | Docker Compose + `.env.oci` | **Not runnable** (no Docker); documents prod procedure |
| `scripts/oci-restore.sh` | `pg_restore --clean` | **Destructive** on target DB — never in 03A |

**Local rehearsal substitute (plan):** copy `06_PHASE_03A_DATA_INTEGRITY_BASELINE.json` + file archive of `data/` (see `07_PHASE_03A_BACKUP_AND_STORAGE_PLAN.md`).

## PostgreSQL tests

| File | Behavior | 03A |
| --- | --- | --- |
| `tests/integration/phase3-postgres.test.ts` | Skips if `resolvePostgresConfigFromEnv` empty; else hits rate limit store and **deletes** test key | Do not run without isolated PG + isolated env |
| `tests/unit/phase1-guards.test.ts` | Config guards only; no live PG | Safe (unit) |

## Risk ranking (execution in wrong environment)

1. **Critical:** `db:up`, `run-drizzle-migrate --apply`, `migrate-json-to-pg` without `--dry-run` on shared DB, `oci-restore.sh`
2. **High:** `migrate-json-to-pg --truncate`, `verify-pg-migration` against live credentials
3. **Medium:** `postgres-discovery.ts` with production `.env`
4. **Low:** `--dry-run` migrator, `--preflight-only`, integrity manifest, unit tests

## Conclusion

All database mutation paths are **documented and gated**. Phase 03A complied by **not invoking** any of the blocked entry points. Next phase must use a **dedicated env file** (not root `.env`), **disposable database**, and **synthetic JSON** for migrate rehearsal.