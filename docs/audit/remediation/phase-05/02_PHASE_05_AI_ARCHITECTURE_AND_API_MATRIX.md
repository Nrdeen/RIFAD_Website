# Phase 05 — AI architecture and API matrix

Path: `C:\Users\nrdan\Desktop\saudiproje-main`

## Request flow

```mermaid
flowchart LR
  Client[AiAssistantWidget / api.ts] --> Router[createAiRouter]
  Router --> Identity[resolveIdentity: session or signed mirbah_ai_gid]
  Router --> Service[AiAssistantService]
  Service --> Limiter[AiUsageLimiter + RateLimitStore]
  Service --> Guard[guardrails validate/sanitize]
  Service --> Tools[marketplaceTools read-only]
  Service --> Provider[GeminiAiProvider or MockAiProvider]
  Service --> Stores[conversations + attachments on DATA_DIR / PG]
```

## Identity and quota keys

| Caller | ownerKey | Quota actorKey |
| --- | --- | --- |
| Authenticated user | `usr:{userId}` | `{userId}` scoped as `usr:` in limiter |
| Guest | `guest:{gid}` | signed cookie gid (not client IP) |

## Costly routes (quota + guest policy)

| Route | Guest dev (`AI_ALLOW_GUEST` default true) | Production default (`AI_ALLOW_GUEST=false`) |
| --- | --- | --- |
| POST `/chat`, `/chat/stream` | Allowed with quota | **401** `ai_auth_required` |
| POST `/transcribe`, `/tts` | Same | **401** |
| POST `/attachments` | Same | **401** |
| GET `/status` | Allowed | Allowed (`guestAccess: login_required`) |

## Environment

| Variable | Role |
| --- | --- |
| `GEMINI_API_KEY` | Server-only; placeholder stripped |
| `AI_PROVIDER` | `mock` blocked in production |
| `AI_ALLOW_GUEST` | `false` default in production |
| `AI_ASSISTANT_ENABLED` | Emergency off |
| `RATE_LIMIT_BACKEND` | `postgres` in production with Postgres storage |

Machine inventory JSON: `12_PHASE_05_AI_ROUTE_INVENTORY.json`.