# 05 — Database & Migrations

## 1. Storage backends

| Backend | When | Location |
|---|---|---|
| JSON (development / current :3002 preview) | `STORAGE_BACKEND` unset or `json` | `data/cms-store.json` (created on the **first** CMS save, never at startup) |
| PostgreSQL (production) | `STORAGE_BACKEND=postgres` | Tables from `drizzle/0019_cms_dynamic_content.sql` |

Both implement the same `CmsStore` interface (`server/cms/store.ts`, `server/cms/pgStore.ts`) and are covered by tests:
`tests/integration/cms-dynamic-content.test.ts` + `cms-scheduling-persistence.test.ts` (JSON) and `tests/integration/cms-postgres.test.ts` (isolated PostgreSQL 17 harness on port 15433 — never the live database).

## 2. Migration 0019 (additive, idempotent, seeds nothing)

| Table | Purpose | Key constraints |
|---|---|---|
| `cms_documents` | One row per content document: current draft, `draft_revision` (optimistic lock), published payload, `published_version`, actors and timestamps | PK `doc_key` |
| `cms_revisions` | Every published version (publish, scheduled publish, restore, unpublish, reset) with full payload | unique `(doc_key, version)`; unique `schedule_id` (a schedule can publish at most once); index `(doc_key, created_at desc)` |
| `cms_schedules` | Scheduled publications with payload snapshot, `run_at`, status (`pending → running → published/cancelled/failed`), lock owner/time, attempts, last error, result version | index `(status, run_at)` |
| `cms_media` | Media library metadata: folder, original name, MIME, bytes, real dimensions, SHA-256, storage provider/key, responsive variants, AR/EN alt text, title, status, replacement history | index `sha256` (dedupe), `(folder, status)` |
| `cms_audit_events` | Who/what/when for every CMS mutation with a bounded diff of changed values (no secrets) | index `created_at desc` |

Properties:
* `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` only — no `DROP`, `ALTER` of existing tables, or data rewrites.
* No seed rows → applying the migration can never overwrite owner content (scenario S14).
* `server/db/schema.ts` declares the same tables for Drizzle.

## 3. Concurrency and integrity

* **Optimistic locking:** every draft save carries `baseRevision`; a stale revision returns `409 cms_conflict` instead of overwriting another admin's work (the admin UI offers "reload latest" or "save my edits over the latest" with confirmation).
* **Atomic publish:** publish writes the published payload, increments the version, appends the revision and clears the draft in one transaction (PG: `SELECT … FOR UPDATE`; JSON: serialized mutation on a copy + atomic temp-file rename).
* **Scheduler:** due schedules are claimed with `FOR UPDATE SKIP LOCKED` (PG) / an in-process claim (JSON); stale `running` claims are recovered after 10 minutes; max 3 attempts; the unique `schedule_id` index guarantees exactly-once publication even with several app instances.
* **Retention:** 80 revisions per document; 5,000 audit events (JSON store); media history keeps the last 5 replaced files.

## 4. Media storage

Uploaded bytes go through the existing media storage layer (`server/mediaStorage.ts`, local by default) under `cms/med_<uuid>.<ext>`. Validation: real type from magic bytes (JPEG/PNG/WebP only — SVG/GIF/HTML rejected), header-parsed dimensions (16–8192 px per side, ≤ 40 MP, anti decompression-bomb), ≤ 5 MB, library quota 1,500 items / 400 MB, SHA-256 de-duplication. Responsive WebP variants (480/768/1280/1920) are produced in the admin's browser (no paid image service) and re-validated server-side.

## 5. Applying the migration in production (owner action)

The live PostgreSQL service was **not** started or modified (restriction §29). To enable the CMS on a PostgreSQL deployment:

1. Take a database backup (standard procedure).
2. Apply `drizzle/0019_cms_dynamic_content.sql` (e.g. `psql "$DATABASE_URL" -f drizzle/0019_cms_dynamic_content.sql` or the project's Drizzle migration flow).
3. Restart the app; the admin overview shows "جداول نظام المحتوى غير مهيأة" until the tables exist (the public site keeps showing the approved defaults/legacy content meanwhile — read-only fallback).
4. Optional verification: `SELECT to_regclass('public.cms_documents');` returns the table name.

Rolling back the schema is not required for code rollback (the old code ignores these tables). Dropping them would delete CMS history — only do so deliberately after exporting.

## 6. JSON development store

* File: `data/cms-store.json` (git-ignored data directory). Written atomically; never created or rewritten at startup (verified by SHA-256 in S14).
* Legacy `data/site-customization.json` is read-only input for the import; the CMS never writes it.
