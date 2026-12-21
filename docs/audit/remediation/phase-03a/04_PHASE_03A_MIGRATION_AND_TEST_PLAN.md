# Phase 03A — Migration rehearsal & test plan (plan only)

**Ticket:** MIRBAH-004A  
**Status:** BLOCKED for execution in 03A — rehearsal steps for **next phase after approval**.

## Drizzle inventory

| idx | tag | Role |
| ---: | --- | --- |
| 0 | `0000_boring_karma` | Base schema (~26 core tables) |
| 1 | `0001_arabic_search_trgm` | Extension + search columns |
| 2 | `0002_google_auth_identities` | OAuth identities; `users.phone` nullable |
| 3 | `0003_commission_system` | Commission tables; notification check replace |
| 4 | `0004_facebook_auth_provider` | Provider check on identities |
| 5 | `0005_listing_views_count` | View counter column |
| 6 | `0006_commission_receipts_and_partial_sales` | Receipts / partial sales; media check drops |
| 7 | `0007_split_data_and_rate_limits` | Split JSON domains + `rate_limit_buckets` |

Journal: `drizzle/meta/_journal.json` — **8 entries**, ordered, `breakpoints: true`.

## Destructive / high-impact SQL (review)

| Migration | Pattern | Risk |
| --- | --- | --- |
| 0002 | `ALTER COLUMN phone DROP NOT NULL`; drop/recreate phone check | Data shape change; acceptable on empty DB |
| 0003–0006 | `DROP CONSTRAINT IF EXISTS` + re-add CHECK | Safe idempotent pattern |
| 0007 | New tables: `contact_inquiries`, `newsletter_subscribers`, `ai_conversation_records`, `rate_limit_buckets` | Additive |
| 0007 | FK `contact_inquiries.user_id` → `users` ON DELETE SET NULL | Orphan-safe |
| (not in drizzle) | `migrate-json-to-pg --truncate` | **TRUNCATES all PG tables** — not part of drizzle |

No `DROP TABLE` in shipped migrations.

## 0007 detail

- **Purpose:** Move split JSON files into relational storage + shared rate limits (`SEC-SPLIT-01`, `SEC-RATE-01`).
- **FK:** `contact_inquiries_user_id_users_id_fk` with duplicate guard in `DO $$ ... EXCEPTION`.
- **Indexes:** received_at/status, newsletter subscribed_at, AI owner_key/updated_at, rate limit PK on `bucket_key`.

**Probe after apply:** `to_regclass('public.contact_inquiries')` (as in `phase3-postgres.test.ts`).

## Migration rehearsal sequence (next phase)

**Preconditions:** isolated PG up; env file **not** root `.env`; baseline `06_PHASE_03A_DATA_INTEGRITY_BASELINE.json` recorded.

1. **Schema dry-run:** `npx tsx scripts/run-drizzle-migrate.ts --dry-run` → expect JSON listing `migrationsFolder` only.
2. **Schema apply:** `... --apply` on disposable DB → verify `__drizzle_migrations` (or migrator success log).
3. **Split probe:** run read-only SQL for `contact_inquiries`, `rate_limit_buckets`, or `postgres-discovery.ts` with isolated env.
4. **JSON preflight:** copy synthetic minimal `store.json` → `migrate-json-to-pg.ts --preflight-only --json-path <synthetic>`.
5. **JSON dry-run:** same path `--dry-run` → expect rollback message, zero committed rows.
6. **Verify (optional commit):** only after explicit approval for synthetic commit — then `verify-pg-migration.ts`.
7. **Integration tests:** `npx tsx --test tests/integration/phase3-postgres.test.ts` with isolated env (expect skip=false).

## Rollback plan (disposable DB)

- Drop entire database or delete embedded `databaseDir` directory.
- **Do not** restore over live JSON; PG rollback does not touch `data/store.json`.

## Test matrix (post-migration)

| Test | Validates |
| --- | --- |
| `phase3-postgres.test.ts` | Rate limits shared in PG; split table presence |
| `verify-pg-migration.ts` | Row counts vs snapshot; FK anomalies |
| `tests/unit/phase1-guards.test.ts` | Prod refuses JSON/local media |
| Isolated harness + `run-phase03-verification.mjs` | App on random port (not 3002) |

## Explicit 03A exclusions

- No `--apply`
- No live `data/store.json` as migrate source
- No Phase 04 production cutover