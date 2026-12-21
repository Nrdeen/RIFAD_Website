# Deployment runbook (documentation — not executed)

1. **Prerequisites:** Node LTS, PostgreSQL 17+, TLS terminator, secrets store.
2. **Install:** `npm ci` on release tag (owner environment).
3. **Build:** `npm run build` → `dist/`.
4. **Migrate:** Apply ordered `drizzle/*.sql` including `0016_admin_enterprise_security.sql`.
5. **Configure:** Production env per `02_ENV_VAR_REFERENCE.md` (no secrets in repo).
6. **Start:** `npm start` or `tsx scripts/start-production.ts` — verify logs show `postgres` backend.
7. **Health:** `GET /api/v1/live` → 200; `GET /api/v1/health` → DB + media ok.
8. **Workers:** Report/monitoring workers start with server; confirm graceful SIGTERM (012A evidence).
9. **Rollback:** Redeploy previous artifact; restore PG from owner backup if migration failed.
10. **Media:** Restore `DATA_DIR` uploads or object storage bucket per DR plan.

No Docker/WSL assumed. No cloud spend in this phase.