# Phase 02 — Authorization matrix (delta)

Audit base: `docs/audit/02_API_SECURITY_MATRIX.md`. هذا الملف يسجل **إضافات/تغييرات** المرحلة 2 فقط.

## Auth `/api/v1/auth/*`

| Method | Path | Authn | CSRF | Change in Phase 02 |
| --- | --- | --- | --- | --- |
| POST | `/register` | anonymous | exempt | Conflict → **202** + `message` موحّد (SEC-ENUM-01). Success stays **201** + session |
| POST | `/login` | anonymous | exempt | Suspended account → **401** generic (was 403) |
| POST | `/change-password` | session | **required** | **New**: updates hash, revokes other sessions |
| POST | `/logout-all` | session | yes | unchanged (session incident uses admin path below) |

## Admin security (new)

All require **admin** session (`requireAdmin` on `/api/v1/admin`).

| Method | Path | Purpose | Execute on live users |
| --- | --- | --- | --- |
| GET | `/security/session-summary` | Counts: active sessions, distinct users | read-only |
| POST | `/security/session-incident` | `dryRun: true` (default): preview refs | **Blocked** unless synthetic target (`Audit*`, `SYNTH*`, `usr_synth_*`, `usr_test_*`) |

## Policy helpers (server)

| Rule | Enforced in |
| --- | --- |
| `canEditListing` | PATCH listings |
| `canAccessConversation` | conversations API |
| `canSuspendUser` / `canChangeUserRole` | admin user actions |
| `requireAdmin` | all `/api/v1/admin/*` |

## WebSocket `/ws`

| Control | Phase 02 |
| --- | --- |
| Origin allow-list | unchanged |
| Identity from cookie only | unchanged |
| Revoked session | `close(4401, 'session ended')` on `onSessionsRevoked` — **regression tested** |

## Rate limiting (SEC-RATE-01)

| Backend | Env | Scope |
| --- | --- | --- |
| `memory` | default | single process |
| `json` | `RATE_LIMIT_BACKEND=json` | persists `rate-limit-buckets.json` under `DATA_DIR` |
| postgres shared | — | **BLOCKED** (no migration in this phase) |

Keys are namespaced (`login:ip:`, `register:ip:`, `google:ip:`, …) so shared store buckets do not collide.