# Sanitized environment variable reference

**Do not edit live `.env` in remediation runs.** Names and behavior from `server/config.ts` / `loadConfig`.

| Variable | Required prod | Purpose |
|----------|---------------|---------|
| `NODE_ENV` | yes | `production` enables fail-closed gates |
| `STORAGE_BACKEND` | yes | Must be `postgres` in production |
| `DATABASE_URL` or `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSWORD` | yes | Postgres connectivity |
| `SESSION_SECRET` | yes | Session + CSRF + TOTP seal pepper |
| `APP_URL` | yes | Trusted origin / SEO |
| `TRUST_PROXY` | recommended | Reverse proxy hop count |
| `RATE_LIMIT_BACKEND` | recommended | `postgres` with PG storage |
| `AI_PROVIDER` | optional | `mock` / `gemini` / `auto` |
| `GEMINI_API_KEY` | if real AI | Secret — never log |
| `ADMIN_MFA_REQUIRED` | optional | Policy flag (not enabled on owner in this phase) |
| `SERVE_FRONTEND` | typical | Serve `dist/` from Node |
| `DATA_DIR` | dev/json only | Forbidden as primary in prod |

Validation: `assertProductionConfig` refuses JSON backend and missing PG in production.