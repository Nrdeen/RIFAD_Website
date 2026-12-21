# RIFAD — رِفاد

**RIFAD (رِفاد)** is a bilingual (Arabic / English) Saudi livestock marketplace platform: listings, breeders, commissions, subscriptions, admin CMS, help center, and messaging. This repository is the full application source (public site + API + admin).

## Stack

| Layer | Technology |
|--------|------------|
| Frontend | React 19, Vite, Tailwind CSS 4 |
| Backend | Node.js, Express, `tsx` runtime |
| Data | JSON file store (dev) or PostgreSQL + Drizzle migrations (production) |
| Auth | Session cookies, OAuth hooks, MFA (TOTP) for staff |
| Realtime | WebSockets |
| Tests | Node test runner, Playwright (integration scripts) |

## Repository layout

| Path | Purpose |
|------|---------|
| `src/` | React UI, CMS consumers, marketplace views |
| `server/` | API, auth, CMS service, storage adapters |
| `server.ts` | HTTP server entry (dev + production mount) |
| `drizzle/` | SQL migrations |
| `tests/` | Unit and integration tests |
| `scripts/` | Dev Postgres, production start, harnesses, screenshots |
| `deploy/` | Example nginx config, Postgres init helpers |
| `public/` | Static brand and marketing assets |
| `docs/` | Engineering and remediation documentation |
| `data/` | **Local only** (gitignored) — JSON store, uploads, backups |

## Prerequisites

- **Node.js** 20+ (24 recommended)
- **npm** (`package-lock.json` committed)
- Optional: **Docker** / **Docker Compose** for Postgres
- Optional: **Playwright** browsers for integration screenshot scripts

## Install

```bash
npm ci
```

Do not copy `node_modules` from another OS; run `npm ci` on the target machine.

## Environment

Copy the template and fill values on the host only (never commit `.env`):

```bash
cp .env.example .env
```

Key variables (see `.env.example` for the full list):

| Variable | Purpose |
|----------|---------|
| `STORAGE_BACKEND` | `json` (local dev) or `postgres` (production) |
| `DATABASE_URL` / `PG*` | PostgreSQL when `STORAGE_BACKEND=postgres` |
| `SESSION_SECRET` | Session signing (32+ chars in production) |
| `APP_URL` / `ALLOWED_ORIGINS` | Public origin(s) for CORS and cookies |
| `BIND_HOST` | Listen address (default `127.0.0.1`; LAN dev uses explicit IP) |
| `GEMINI_API_KEY` | Optional AI assistant |
| OAuth vars | Google / Facebook client IDs and secrets |

## Development

```bash
npm run dev
```

Default port is **3000** unless `APP_PORT` or `PORT` is set. The server serves the Vite SPA in development and the JSON API from an isolated `DATA_DIR` under `data/` when using `STORAGE_BACKEND=json`.

## PostgreSQL (local)

```bash
npm run db:up          # helper script
# or use deploy/docker-compose.yml and drizzle migrations
```

Apply migrations from `drizzle/` using your Drizzle workflow before pointing `STORAGE_BACKEND=postgres` at the database.

## Quality gates

```bash
npm run lint           # TypeScript + ESLint (scripts)
npm test               # Unit + integration (isolated JSON; PG suites need scripts/pg17-isolated-harness.mjs)
npm run build          # Production frontend → dist/
npm start              # Production entry (tsx scripts/start-production.ts)
```

## Deployment (overview)

1. Set `NODE_ENV=production`, `STORAGE_BACKEND=postgres`, and secrets on the host.
2. `npm ci && npm run build`
3. Run `npm start` behind HTTPS reverse proxy (see `deploy/nginx.conf.example` / `deploy/nginx.oci.conf`).
4. Run database migrations on Postgres before traffic.

Details live in `docs/` and `deploy/`; do not expose `data/` or raw JSON stores on the public internet.

## Security

- Session cookies are `HttpOnly`; production uses `__Host-` cookie name when configured.
- API routes enforce origin checks and RBAC for admin surfaces.
- Never commit `.env`, `data/store.json`, uploads, or database dumps.
- Rotate `SESSION_SECRET` and database credentials independently per environment.

## Languages

- **Arabic (RTL)** is the primary UX; **English (LTR)** is supported across marketplace, help center, and CMS-published content.
- User language preference is stored client-side (`souq-lang`) and honored by the CMS runtime.

## License

No license file is included unless the repository owner adds one explicitly.