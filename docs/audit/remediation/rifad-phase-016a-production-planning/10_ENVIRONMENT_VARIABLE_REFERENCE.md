# 10 — Environment variable reference (sanitized)

**No secret values.** Production secrets via host secret manager; file `.env` not committed.

## Core

| Variable | Purpose | Prod notes |
|----------|---------|------------|
| `NODE_ENV` | `production` enables hardening | Required |
| `APP_PORT` / `PORT` | Listen port | Often 3000 behind proxy |
| `BIND_HOST` | Listen interface | Default `127.0.0.1` |
| `APP_URL` | Canonical HTTPS origin | Required for OAuth/links |
| `ALLOWED_ORIGINS` | CSV of origins | HTTPS only in prod |
| `SESSION_SECRET` | CSRF/session HMAC | ≥32 chars in prod |
| `DATA_DIR` | JSON/media path (dev) | PG still uses for uploads if local media |
| `STORAGE_BACKEND` | `json` \| `postgres` | **postgres** in prod |
| `DEMO_ACCOUNTS` | Seed demos | **Forbidden** in prod |

## PostgreSQL

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Connection URI |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Discrete credentials |
| `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD` | Aliases |
| `PG_SSL_MODE` | `disable` \| `require` \| `verify-full` |
| `PG_POOL_MAX` | Pool size |
| `PG_CONNECT_TIMEOUT_MS` | Connect timeout |

## Media (S3-compatible)

| Variable | Purpose |
|----------|---------|
| `MEDIA_STORAGE_PROVIDER` | e.g. `s3`, `r2`, `gcs`, `local` |
| `MEDIA_BUCKET`, `MEDIA_REGION`, `MEDIA_ENDPOINT` | Bucket config |
| `MEDIA_ACCESS_KEY_ID`, `MEDIA_SECRET_ACCESS_KEY` | Credentials |
| `MEDIA_FORCE_PATH_STYLE`, `MEDIA_KEY_PREFIX` | S3 behavior |

## OAuth

| Variable | Purpose |
|----------|---------|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_REDIRECT_URI` | Facebook |

## AI / Gemini

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Provider key |
| `AI_PROVIDER` | `gemini` (prod expectation) |
| `AI_MODEL`, `AI_ADMIN_MODEL` | **Pin** `gemini-3.5-flash-lite` unless owner approves |
| `AI_FREE_TIER_SHARED_QUOTA` | Shared daily outbound cap |
| `AI_GLOBAL_DAILY_PROVIDER_QUOTA` | Numeric cap |
| `AI_ASSISTANT_ENABLED`, `AI_ALLOW_GUEST` | Feature flags |
| `AI_*` limits | Message length, quotas, timeouts, attachment sizes |
| `MIRBAH_PROVIDER_EMERGENCY_STOP` | Kill switch |
| `MIRBAH_B1_DISABLE_MODEL_FALLBACK` | No paid fallback |

## Newsletter worker

| Variable | Purpose |
|----------|---------|
| `NEWSLETTER_SEND_WORKER_ENABLED` | `true` to run in-process worker |
| `NEWSLETTER_SEND_WORKER_TICK_MS` | Poll interval |
| `NEWSLETTER_SEND_WORKER_BATCH_SIZE` | Batch claim |
| `NEWSLETTER_SEND_RATE_PER_TICK` | Throttle |

## Rate limits & sessions

| Variable | Purpose |
|----------|---------|
| `RATE_LIMIT_BACKEND` | `json` \| `postgres` |
| `TRUST_PROXY` | Proxy hop count |
| `SESSION_IDLE_DAYS`, `SESSION_MAX_DAYS` | Session TTL |

## Operator / incident (non-prod typically)

| Variable | Purpose |
|----------|---------|
| `SESSION_INCIDENT_*` | Session incident tools |
| `MIRBAH_PG_ISOLATED_ENV` | Test harness only |

## Email transport

Provider-specific vars resolved in `emailTransport.ts` — set per chosen vendor (SMTP host, API key names); document in runbook when vendor selected (**owner decision**).