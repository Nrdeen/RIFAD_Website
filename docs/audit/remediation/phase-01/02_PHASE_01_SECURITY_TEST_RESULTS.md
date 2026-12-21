---
cursor:
  subagentId: "bc-6fe0fb94-b66f-51ae-a765-14ed59e5e12a"
---

# Phase 1 security test results

Date: Thursday 17 Dec 2026, about 15:20–15:24 Europe/Istanbul.  
App root: `C:\Users\nrdan\Desktop\saudiproje-main`.  
No secret values, passwords, tokens, store records, or file bodies are recorded here.

Passing commands are not a production sign-off. Runtime production is **BLOCKED**, not PASS. The app is not production-ready.

## Command results

Working directory: `C:\Users\nrdan\Desktop\saudiproje-main`.

| Command | Exit | Result |
| --- | --- | --- |
| `npm run typecheck` (`tsc -p tsconfig.json --noEmit`) | 0 | no diagnostics |
| `npm run lint` | 0 | **same command as typecheck**. `package.json` `lint` is `tsc -p tsconfig.json --noEmit`. No ESLint and no security lint |
| `npm test` | 0 | 18 passed, 0 failed, 0 skipped, duration 4230.1 ms. The previous 8 tests still ran (`post-login-celebim` 4, `site-search` 4). Added 10 phase-1 tests |
| `npm run build` (`vite build`, Vite 8.3.8) | 0 | built in 2.01s. Regenerated `dist/` |

Phase-1 tests use a temporary data directory, synthetic or seed data inside that directory, a free loopback port, `AI_ASSISTANT_ENABLED=false`, no Gemini call, and no OAuth token exchange. They do not write `C:\Users\nrdan\Desktop\saudiproje-main\data\store.json`. Temporary directories are removed in `finally`.

## HTTP before the code change

Listener: `0.0.0.0:3002`, this app's `tsx server.ts`. Status and length only.

| Request | Status |
| --- | --- |
| `GET /data/store.json` | 200 `application/json`, length 124128 |
| `GET /data/inquiries.json` | 200, length 723 |
| `GET /server.ts` | 200, length 235237 |
| `GET /package.json` | 200, length 1529 |
| `GET /.env` | 403 |
| `GET /api/v1/ready` | 200 |
| `GET /api/v1/health` | 200 |

That process was then stopped. After the work, `0.0.0.0:3002` and `127.0.0.1:3002` had no listener. A second server was not started on the live data directory.

## HTTP after, isolated dev server

One `startServer` with `NODE_ENV=development`, `STORAGE_BACKEND=json`, `BIND_HOST=127.0.0.1`, `TRUST_PROXY=0`, `DEMO_ACCOUNTS=false`, frontend enabled, data dir under the OS temp folder, port chosen by binding `127.0.0.1:0` and then using that port. Vite HMR is attached to that same HTTP server (`server.ws.server`).

| Check | Result |
| --- | --- |
| Bound address | `127.0.0.1`. `netstat` local address for the port is `127.0.0.1` only. Loopback connect succeeds |
| `GET` and `HEAD` of `/data/store.json`, inquiries, newsletter, ai conversations, encoded and nested variants, `/server.ts`, `/server/config.ts`, `/package.json`, `/package-lock.json`, `/.env`, `/.git/HEAD`, `docs/audit/01` and `02`, `finalproje/package.json`, `_marai_admin_design/package.json`, backups, raw uploads, logs, demo results, seed script, `/@fs/` of the live store path and of a temp canary | status is 403 or 404. Status 200 fails the test. Body is not the SPA shell and does not contain the canary |
| `GET /`, `/src/main.tsx`, `/src/index.css`, `/assets/aistudio/style_cc72e555.css`, emblem PNG, `/theme-init.js` | 200. CSS content-type contains `css`. PNG content-type is `image/` |
| `GET /@vite/client` | 200 and the body contains an HMR marker |
| `GET /` with `Host: evil.example` | 403, not the SPA shell |
| `GET /api/v1/auth/google/callback` with `X-Forwarded-Host: evil.example` and `X-Forwarded-Proto: https` while `TRUST_PROXY=0` | HTML `data-origin` is the loopback origin. `evil.example` is absent. No Google token request |
| `GET /api/v1/does-not-exist` | 404 JSON, not SPA HTML |
| Admin anonymous / synthetic buyer | 401 / 403 |
| Register with `role=admin` | 201 and stored role `buyer` |
| Login without Origin, and with `Origin: http://evil.example` | 403 |
| Authenticated read-all without CSRF / with CSRF | 403 / 200 |
| Non-owner `PATCH` of a published seed listing | 403. Title canary not stored. Status stayed `Published` |
| Anonymous `status=Pending` | only `Published` rows |
| Bootstrap sellers | objects have no `phone`, `whatsapp`, or `email` keys |
| Published listing image via `GET /api/v1/media/:id` | 200 and the synthetic PNG bytes. `GET /data/uploads/<same file>` is not 200 |
| Receipt media, anonymous | 404 and the receipt canary is absent. `/@fs/` of that file is not 200 |
| WebSocket `/ws` with `Origin: http://evil.example` | 403 |

## Production gates

These do not start a healthy production process.

| Check | Result |
| --- | --- |
| Dev `loadConfig` | JSON storage, `listenHost=127.0.0.1`, demo accounts off |
| `BIND_HOST=0.0.0.0` | throws. Default remains loopback |
| Production `STORAGE_BACKEND=json` | throws. Refuses JSON |
| Production backend unset | throws. Does not default to JSON |
| `DEMO_ACCOUNTS=true` in production | throws |
| Wildcard `ALLOWED_ORIGINS` | throws |
| `APP_URL=http://...` in production | throws |
| Missing `SESSION_SECRET` | throws |
| Missing `APP_URL` and `ALLOWED_ORIGINS` | throws |
| Missing `dist/index.html` | `startServer` throws before creating `store.json` |
| In-process production static app | client route returns the shell. `/data/store.json` and `/.env` are not 200 and do not return the canary. `/api/v1/health` is 404 JSON |
| `STORAGE_BACKEND=postgres` with `postgresql://phase1@127.0.0.1:1/phase1` and `serveFrontend: false` | start throws. `store.json` is not created. Error text does not contain the session secret or a `postgres://` URL |
| `node tsx scripts/start-production.ts` with `STORAGE_BACKEND=json` | exit 1. Output does not contain the planted session marker or a `postgres://` URL. Output matches the JSON/postgres refusal. No `store.json` |

`resolveTrustedRequestOrigin` unit cases: an allow-listed `Origin` is kept; an evil `Origin` or `Host` is dropped; with `trustProxy: false`, forwarded host and proto are ignored; with `trustProxy: true`, a forwarded host is used only when that origin is allow-listed, and `evil.example` falls back to the canonical `APP_URL`.

Demo startup on a temp store: log lines do not contain `one-time password` or `password:`. A second start keeps the same Argon2 hash for the existing demo credential. The hash is not printed here.

## Runtime production

**BLOCKED.** No Postgres instance was contacted successfully. Rejection was tested. A production process serving traffic was not started, so production headers, the Secure cookie, and a live `backend=postgres` ready check were not observed on a running server.
