# Phase 03A — Backup, restore rehearsal & production media gate

**Ticket:** MIRBAH-004A — **plan only**, no backup execution on live data beyond read-only manifest.

## 9) Backup / restore rehearsal plan

### Baseline (completed in 03A)

- `06_PHASE_03A_DATA_INTEGRITY_BASELINE.json` — SHA-256, sizes, directory counts for `C:\Users\nrdan\Desktop\saudiproje-main\data`.
- Re-run same generator before/after any future mutate phase to detect drift.

### Tier 1 — JSON / files (local, no PG)

| Step | Action | 03A |
| --- | --- | --- |
| B1 | Read-only manifest | **Done** |
| B2 | Copy archive `data/store.json`, split JSON files, `uploads/`, `backups/` to timestamped folder under `D:\mirbah-backups\` or `data/backups/` **copy** | **Next phase** (operator); use robocopy/xcopy; no deletes at source |
| B3 | Verify copy hashes match manifest | Next phase |

### Tier 2 — PostgreSQL (after isolated PG exists)

| Step | Action | Tool |
| --- | --- | --- |
| P1 | Logical backup disposable DB only | `pg_dump` from `C:\Program Files\PostgreSQL\17\bin` **or** embedded tooling |
| P2 | Restore into **new** empty database | `pg_restore` / drop+recreate DB |
| P3 | Parity check | `verify-pg-migration.ts` |

**Never** point `oci-restore.sh` or `pg_restore --clean` at a shared/production database in rehearsal.

### Tier 3 — Production (OCI)

| Script | Requires | Local 03A |
| --- | --- | --- |
| `scripts/oci-backup.sh` | Docker Compose, `.env.oci` | **Not rehearsed** (no Docker) |
| `scripts/oci-restore.sh` | Docker + dump file | **Not rehearsed** |

Document only; execute on OCI host in deployment runbook.

### Restore drill acceptance (future)

1. Restored files hash-equal baseline OR documented intentional diff.
2. App `STORAGE_BACKEND=json` boots on **copy** `DATA_DIR` in temp path only.
3. PG restore: migrations version matches journal idx 7; split tables present.

## 10) Production media gate & local prod-like testing

### Production gates (code — `server/config.ts`)

| Gate | Rule |
| --- | --- |
| `STORAGE_BACKEND` | `postgres` required when `NODE_ENV=production` |
| `MEDIA_STORAGE_PROVIDER` | `local` **refused** in production |
| Object storage | `s3` / `r2` / `gcs` need bucket + keys + region/endpoint |

### `scripts/migrate-media-to-object.ts`

- Non-destructive to local files and remote objects.
- Needs valid object-storage credentials + PostgreSQL (or JSON) metadata backend.
- Modes: `--dry-run`, `--verify-only`, `--rollback-to-local`.

### Local prod-like strategy **without cloud credentials**

| Goal | Approach | Feasibility |
| --- | --- | --- |
| Prod config validation | `NODE_ENV=production` with **incomplete** media env → expect **throw** at startup (unit tests already cover guards) | **Ready now** (unit) |
| Full prod stack | Needs real or **local S3-compatible** (MinIO) + secrets | **BLOCKED** without credentials or extra install |
| Media behavior dev | Stay on `MEDIA_STORAGE_PROVIDER=local` with `NODE_ENV=development` | Current desktop setup |
| Commission / Gemini / UI | Out of 03A scope per ticket | No change |

### Recommended prod-like path (post-approval)

1. Isolated PG + synthetic data (no live import).
2. `NODE_ENV=production` smoke with **mock** media provider injection only if code supports test doubles — otherwise document **BLOCKED** until bucket credentials bound via team secrets (not in chat/logs).
3. Run `phase1-guards.test.ts` and `/api/v1/ready` on isolated postgres **dev** env first; prod-like bind test on loopback only.

## Storage layout reference

| Path | Role |
| --- | --- |
| `data/store.json` | Primary JSON marketplace state (live) |
| `data/inquiries.json`, `newsletter-subscribers.json`, `ai-conversations.json` | Split domains (pre-PG / dual-write era) |
| `data/uploads/` | Local media bytes |
| `data/backups/` | Existing operator backups (7 files at baseline) |

## 03A compliance

- No restore executed.
- No `migrate-media-to-object` run.
- No cloud secrets requested or recorded.