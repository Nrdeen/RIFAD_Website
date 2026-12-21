# 05 — PostgreSQL production plan

## Mandatory (code-enforced)

- `NODE_ENV=production` + `STORAGE_BACKEND=postgres`.
- Credentials via `DATABASE_URL` **or** `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSWORD` (aliases `SQL_*`).
- `PG_SSL_MODE`: `require` or `verify-full` in production (default `require` when unset in prod).

## Pool & timeouts

| Variable | Default | Notes |
|----------|---------|-------|
| `PG_POOL_MAX` | 10 | Raise only with PG `max_connections` headroom |
| `PG_CONNECT_TIMEOUT_MS` | 10000 | |

## Migrations

- Apply Drizzle migrations as part of deploy (image includes `drizzle/`).
- Run from controlled operator step — **not** on every request.
- Keep migration idempotency per repo scripts (`scripts/rifad-*-pg-*` patterns in audit history).

## Rate limiting

- Production + postgres storage → prefer `RATE_LIMIT_BACKEND=postgres` for multi-instance consistency.

## HA (*future*)

- Managed failover / PITR from provider.
- App: single writer assumption today — no built-in read-replica routing in code.