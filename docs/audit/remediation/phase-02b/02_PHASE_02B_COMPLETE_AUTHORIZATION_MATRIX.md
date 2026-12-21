# Phase 02B — Complete authorization matrix

Base: `docs/audit/02_API_SECURITY_MATRIX.md` + Phase 01/02 deltas.  
Updated: Thursday 17 Dec 2026 (Europe/Istanbul). Scope: `C:\Users\nrdan\Desktop\saudiproje-main`.

Global: `/api/v1/*` uses `attachAuth` + `mutationGuard` unless noted. Mutations need trusted `Origin`/`Referer`; session mutations need `x-csrf-token` except pre-session auth posts.

## Probes

| Method | Path | Authn | CSRF | Notes |
| --- | --- | --- | --- | --- |
| GET | `/api/v1/live` | anonymous | n/a | liveness |
| GET | `/api/v1/health` | anonymous | n/a | no secrets |
| GET | `/api/v1/ready` | anonymous | n/a | backend + media provider |

## Auth `/api/v1/auth/*`

| Method | Path | Authn | CSRF | Authz / notes |
| --- | --- | --- | --- | --- |
| GET | `/me` | optional | no | csrf only when session |
| GET | `/google/config`, `/facebook/config` | anonymous | no | public OAuth metadata |
| POST | `/register` | anonymous | exempt | **201** session + user; **202** unified ack only (SEC-ENUM-01) |
| POST | `/login` | anonymous | exempt | suspended → **401** generic |
| POST | `/change-password` | session | **yes** | revokes other sessions; rate limited |
| POST | `/google`, `/facebook` (+ link variants) | mixed | per route | injectable verifier in tests |
| GET | `/google/url`, `/facebook/url`, callbacks | mixed | OAuth flow | |
| POST | `/complete-profile` | session | yes | self only |
| POST | `/logout`, `/logout-all` | session | yes | self |

## Admin security (02/02B)

| Method | Path | Authn | CSRF | Execute |
| --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/security/session-summary` | **admin** | no (GET) | read-only counts |
| POST | `/api/v1/admin/security/session-incident` | **admin** | yes | default `dryRun: true`; execute needs `SESSION_INCIDENT_EXECUTE` + `usr_synth_*` / `usr_test_*` target only |

All other `/api/v1/admin/*` routes: **admin** session (`requireAdmin` on mount).

## AI `/api/v1/ai/*`

| Method | Path | Authn | CSRF (if session) | Owner scope |
| --- | --- | --- | --- | --- |
| GET | `/status` | anonymous | n/a | public config |
| GET/POST | `/conversations` | guest or session | yes if session | owner key |
| GET/PATCH/DELETE | `/conversations/:id` | guest or session | yes if session | id owner |
| POST | `/feedback`, `/attachments`, `/transcribe`, `/tts`, `/chat`, `/chat/stream` | guest or session | yes if session | owner + quotas |

## Marketplace (representative `/api/v1/*`)

| Method | Path | Authn | Authz |
| --- | --- | --- | --- |
| GET | `/bootstrap`, `/search`, `/listings`, `/listings/:id` | optional | public vs owner/admin visibility |
| PATCH | `/listings/:id` | session | `canEditListing` owner/admin; not IDOR |
| POST | `/listings/:id/contact` | session | published listing |
| POST | `/listings/:id/mark-sold` | session | owner; commission path |
| GET/POST | `/conversations`, messages, offers | session | `canAccessConversation` / seller rules |
| POST | `/media/upload` | session | uploader |
| GET | `/media/:id` | optional | `getMediaAssetForViewer` |
| DELETE | `/media/:id` | session | uploader or admin |
| GET | `/site-customization` | anonymous | public document |
| PUT | `/site-customization` | admin | `requireAdmin` |

Full admin catalog matches Phase 01 matrix: overview, users, sellers, reports, audit-logs, listings moderation, catalog CRUD, commissions, inquiries, reviews, design.

## WebSocket

| Path | Authn | Authz |
| --- | --- | --- |
| `/ws` | session cookie + allowed Origin | identity from server session only; revoked → **4401** |

## Rate limiting (SEC-RATE-01)

Namespaced keys (`login:ip:`, `register:ip:`, `register-conflict:ip:`, `pwd-change:ip:`, …). Backends: `memory` (default), `json` (`RATE_LIMIT_BACKEND=json` → `DATA_DIR/rate-limit-buckets.json`).

## Phase 02B policy changes

| Control | Rule |
| --- | --- |
| Registration UI | Must not treat HTTP **202** as logged-in success |
| Session incident execute | No display-name patterns; id prefix + env gate |
| Isolated testing | Harness refuses live `data/` tree |