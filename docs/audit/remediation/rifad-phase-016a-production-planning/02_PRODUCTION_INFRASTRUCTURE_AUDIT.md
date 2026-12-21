# 02 — Production infrastructure audit (codebase discovery)

**Scope:** Read-only inventory of `saudiproje-main`. No services started or changed.

## Runtime & build

| Item | Finding |
|------|---------|
| Node | **22** (`Dockerfile` bookworm-slim) |
| Entry | `tsx server.ts` (dev); production image runs same + built `dist/` |
| Frontend | Vite → static `dist/` served by Express |
| Typecheck | `tsc -p tsconfig.json` |
| Tests | `tsx --test` + isolated PG harness (`tests/helpers/register-isolated-pg.ts`) |

## Data & migrations

| Item | Finding |
|------|---------|
| Dev default | `STORAGE_BACKEND=json`, `DATA_DIR` + `store.json` file lock |
| Production rule | `NODE_ENV=production` **requires** `STORAGE_BACKEND=postgres` (`server/config.ts`) |
| ORM | Drizzle — `server/db/`, `drizzle/`, `drizzle.config.ts` |
| Repos | `jsonRepository.ts`, `postgresRepository.ts` |

## Docker & deploy artifacts

| Item | Finding |
|------|---------|
| Root `Dockerfile` | Multi-stage, ARM64/AMD64 noted, non-root `node`, `PORT=3000`, heap `--max-old-space-size=768` |
| `finalproje/Dockerfile` | Legacy/alternate tree — treat root as canonical |
| Compose | No root `docker-compose.yml` in canonical tree (verify before launch) |

## Edge / TLS / proxy

| Item | Finding |
|------|---------|
| Bind | Default **127.0.0.1** only; all-interface bind **refused** |
| `APP_URL` | Canonical HTTPS origin in prod |
| `ALLOWED_ORIGINS` | Required in prod (HTTPS) |
| `TRUST_PROXY` | Configurable hop count for `req.ip` |
| TLS termination | **External** (reverse proxy / load balancer) — not terminated in Node |

## WebSockets & realtime

| Item | Finding |
|------|---------|
| Module | `server/realtime.ts`, wired from `server.ts` |
| Origin policy | Same `allowedOrigins` as HTTP |

## Media & reports storage

| Item | Finding |
|------|---------|
| Local | `data/uploads`, `LocalMediaStorageAdapter` |
| Cloud | S3-compatible (`MEDIA_*` env): AWS, R2, GCS patterns in `mediaStorage.ts` |
| Reports | `server/admin/reports/reportArtifactStore.ts` — disk artifacts per job |
| Admin PDF/XLSX | Generated on demand |

## Background workers (in-process)

| Worker | Module |
|--------|--------|
| Newsletter send | `NewsletterSendWorker` + `loadNewsletterWorkerConfig` |
| Scheduled reports | `AdminReportScheduleWorker` |
| Monitoring | `AdminMonitoringWorker` |

**Note:** Workers run **inside** the Node process (not separate queue workers unless scaled-out design added).

## AI quota persistence

| Item | Finding |
|------|---------|
| Shared free-tier state | File under campaign `tier3-data/shared-free-tier-quota-state.json` (B2); production uses `providerOutboundGuard` + env caps |
| B1/B2 ledgers | Separate campaign files — **do not reset** for ops |

## Health & readiness

| Endpoint / check | Purpose |
|------------------|---------|
| `/api/v1/health` | Public health (tests reference) |
| Repository `healthCheck()` | JSON/PG + media adapter |
| DB startup | `verifyDatabaseStartup` in `server/db/client.ts` |
| Admin monitoring `/health` | Sub-router |

## Logging & security gates

| Area | Implementation |
|------|----------------|
| Startup redaction | `redactStartupMessage` |
| HTTP guard | `httpGuard.ts` — blocked paths, host header, origins |
| Auth | Sessions, CSRF, rate limits (PG or JSON backend) |
| Admin enterprise | RBAC middleware, MFA routes (`adminEnterprise`) |
| Privacy | Export/deletion routes + outbound redaction |
| AI | `providerOutboundGuard`, emergency stop env flags |