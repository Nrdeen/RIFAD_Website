# API security matrix — Mirbah

Audit date: Thursday 17 Dec 2026, Europe/Istanbul. Target: `http://127.0.0.1:3002` on `C:\Users\nrdan\Desktop\saudiproje-main`.  
Global gate for `/api/v1/*` except probes registered earlier: `attachAuth` + `mutationGuard` (`server.ts` 284). Mutations need an allow-listed `Origin` (or a valid `Referer`). If a session exists, mutations also need `x-csrf-token`, except the pre-session auth posts listed below. Admin routes additionally pass `requireAdmin` (`server.ts` 307).

Legend: Authn = anonymous / session / admin. Runtime column is only what this audit executed. "code" means read, not called.

## Probes (before auth)

| Method | Path | Authn | CSRF | Limit | Runtime |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/live` | anonymous | n/a | none | not called |
| GET | `/api/v1/health` | anonymous | n/a | none | 200, `backend=json`, no CSP/HSTS, `nosniff`, `no-store`, no `X-Powered-By` |
| GET | `/api/v1/ready` | anonymous | n/a | none | 200, json + local media, checks true, no connection string |

## Auth `/api/v1/auth/*` (`server/auth/routes.ts`)

| Method | Path | Authn | CSRF token | Notes | Runtime |
| --- | --- | --- | --- | --- | --- |
| GET | `/me` | optional | no | returns csrfToken only to the session | 200 for buyer; self fields include phone/email of self only |
| GET | `/google/config` | anonymous | no | public client id | not called; bootstrap said google enabled and code flow enabled |
| GET | `/facebook/config` | anonymous | no | public app id | bootstrap `facebookEnabled=false` |
| POST | `/register` | anonymous | exempt | origin required; role cannot be admin; 10/hour + 5 conflicts/hour | 201 buyer; `role=admin` stored as buyer |
| POST | `/login` | anonymous | exempt | origin required; 5/identifier and 30/IP per 15 min | no origin 403 `bad_origin`; unknown phone 401 |
| POST | `/google` | anonymous | exempt | verifies Google ID token | not called |
| GET | `/google/url` | anonymous | no | signed state, 10 min | not called |
| GET | `/google/callback.js` | anonymous | no | static script | not called |
| GET | `/google/callback` | anonymous | n/a (OAuth) | sets session cookie; HTML escaped | not called |
| POST | `/google/link-with-password` | anonymous | exempt | links after password | not called |
| POST | `/google/link` | session | yes | code | not called |
| GET/POST | `/facebook/*` | mixed | callback is GET | Facebook disabled in public config | not called |
| POST | `/complete-profile` | session | yes | code | not called |
| POST | `/logout` | session | yes | code | not called |
| POST | `/logout-all` | session | yes | code | not called |

## AI `/api/v1/ai/*` (`server/ai/routes.ts`)

Guest allowed. Owner key is `usr:<id>` or `guest:<signed id>`. Quotas are in-memory.

| Method | Path | Authn | Runtime |
| --- | --- | --- | --- |
| GET | `/status` | anonymous | 200, mode `gemini`, configured true, daily limit 20. Key not returned |
| GET/POST | `/conversations` | anonymous or session | not called (would write) |
| GET/PATCH/DELETE | `/conversations/:id` | owner of that key | not called |
| POST | `/feedback` | owner | not called |
| POST/GET/DELETE | `/attachments` | owner; magic bytes in code | not called |
| POST | `/transcribe` `/tts` | guest or session; Gemini | not called |
| POST | `/chat` | guest or session | injection phrase → 400 `prompt_injection_blocked`. No successful completion |
| POST | `/chat/stream` | guest or session | not called |

## Marketplace `/api/v1/*` (`server.ts`)

| Method | Path | Authn | Authz in repository | Limit | Runtime |
| --- | --- | --- | --- | --- | --- |
| GET | `/bootstrap` | optional | public sellers whitelisted; private lists only for viewer; admin reports only if admin | none | 200; sellers have no phone/email; reports length 0 for anon; IBAN key present, value empty |
| GET | `/me/activity` | session | own rows | none | 200; other new user id absent |
| POST | `/contact` | optional | honeypot; writes `inquiries.json` | 15 / 15 min | honeypot → 400 (no store intended) |
| POST | `/service-requests` | optional | writes inquiries; no honeypot | same limiter | not called |
| POST | `/newsletter` | optional | writes subscriber file; existing email returns 200 | same limiter | not called |
| GET/POST | `/sellers/:sellerId/reviews` | GET optional, POST session | code | reviews 10 / 15 min | not called |
| POST | `/notifications/:id/read` `/notifications/read-all` | session | own user id | read limiter | read-all with CSRF 200; without 403 |
| GET | `/search` | optional | public search | none | not called |
| GET | `/listings` | optional | non-published hidden unless owner/admin | none | anon `status=Pending` returned only `Published` |
| GET | `/listings/:id` | optional | `canViewListing` | none | used after IDOR patch; status stayed Published |
| POST | `/listings/:id/view` | optional | published view | 120 / 5 min | not called (would increment) |
| POST | `/listings/:id/contact` | session | published listing; returns phone | 15 / 15 min | 200 with phone field present; value not recorded |
| GET | `/listings/:id/likes` | optional | view rule | none | not called |
| POST/PUT/DELETE | `/listings/:id/like` | session | published | 30 / 5 min | not called |
| GET/POST | `/listings/:id/comments` | GET optional, POST session | published | comments 15 / 10 min | not called |
| PATCH/DELETE | `/comments/:id` | session | author, or admin for delete | same | not called |
| POST | `/media/upload` | session | magic bytes; uploader id | 40 / 15 min | not called |
| GET/HEAD | `/media/:id` | optional | `getMediaAssetForViewer` | none | traversal id → 404. Direct `/data/uploads/<file>` is outside this route and returned 200 (SEC-DEV-01) |
| DELETE | `/media/:id` | session | uploader or admin | 60 / 15 min | not called |
| POST | `/listings` | session | phone required; non-admin → Pending | 15 / 15 min | not called |
| PATCH | `/listings/:id` | session | owner or admin. **Owner may set Sold with no commission row (SEC-COM-01)** | 40 / 15 min | non-owner → 403, title unchanged |
| GET | `/commission/settings` | optional | full settings object including bank fields | none | seen via bootstrap; IBAN empty |
| POST | `/listings/:id/mark-sold` | session | owner; client supplies amount and channel (SEC-COM-02) | update limiter | not called |
| POST | `/listings/:id/request-featured` | session | owner | update limiter | not called |
| POST | `/commissions/declare` `/commissions/submit` | session | seller; client amount | 25 / 15 min | not called |
| POST | `/favorites/toggle` | session | own | 60 / 5 min | not called |
| GET/POST | `/conversations` | session | participant | start 25 / 15 min | own list empty |
| POST | `/conversations/:id/messages` | session | participant | 60 / 5 min | missing id → 404 |
| POST | `/conversations/:id/read` | session | participant | read limiter | not called |
| GET/POST | `/listings/:id/offers` | GET optional, POST session | public bid shape hides buyerId | 20 / 15 min | 200; sample had no `buyerId` |
| POST | `/offers/:id/respond` | session | seller or admin | 40 / 15 min | not called |
| GET/POST | `/seller/verification` | session | self | 5 / hour on request | not called |
| POST | `/reports` | session | code | 10 / 15 min | not called |
| GET | `/site-customization` | anonymous | public document | none | not called |

## Admin `/api/v1/admin/*`

All of the following require an admin session (401 if absent, 403 if present but not admin). Runtime check: `GET /users` as anonymous = 401, as buyer = 403. Other admin handlers were not called.

`GET /overview`, `GET /users`, `POST /users/:id/suspend`, `POST /users/:id/reactivate`, `GET /sellers`, `POST /sellers/:userId/verification`, `GET /reports`, `POST /reports/:id/resolve`, `GET /audit-logs`, `POST /listings/:id/approve`, `POST /listings/:id/reject`, `POST /breeds`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`, `POST /listings/auto-categorize`, `GET /comments`, `GET /commissions`, `PATCH /commission-settings`, `PUT /site-customization`, `POST /site-customization/reset`, `POST /commissions/:id/review`, `POST /users/:id/role`, `PATCH /listings/:id`, `DELETE /listings/:id`, `PATCH/DELETE /breeds/:id`, `POST/PATCH/DELETE /prices`, `POST/PATCH/DELETE /faqs`, `GET /reviews`, `DELETE /reviews/:id`, `GET /inquiries`, `PATCH /inquiries/:referenceId`.

`GET /inquiries` and `PATCH /inquiries/:referenceId` read the JSON file, not Postgres (`server.ts` 2203–2328). They are behind `requireAdmin`.

## WebSocket

| Path | Authn | Runtime |
| --- | --- | --- |
| `GET` upgrade `/ws` | session cookie + allow-listed Origin | bad origin 403; valid cookie received `notifications:init` |

## Files the API does not intend to serve

These returned 200 from the running dev process because Vite is mounted (`server.ts` 2386–2391). They are not API routes.

| Path | Runtime status |
| --- | --- |
| `/data/store.json` | 200 `application/json` |
| `/data/inquiries.json` | 200 |
| `/data/newsletter-subscribers.json` | 200 |
| `/data/ai-conversations.json` | 200 |
| `/server.ts` | 200 |
| `/package.json` | 200 |
| `/.env` and `/@fs/<project>/.env` | 403 |
