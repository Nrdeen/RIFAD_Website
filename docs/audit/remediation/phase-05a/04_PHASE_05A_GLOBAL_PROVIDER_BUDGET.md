# Phase 05A — Global provider budget

## Design

- Class: `server/ai/globalProviderBudget.ts`
- Store key: `ai:provider:global:YYYY-MM-DD` (UTC), shared via `RateLimitStore` (Postgres in prod).
- Reserved in `AiAssistantService` **before** per-user quota and **before** `generateReply` / STT / TTS.
- Rejection codes: `ai_budget_not_configured` (prod + Gemini key + no env quota), `ai_global_budget_exceeded`.

## Tests (`tests/integration/sec-ai-phase05a.test.ts`)

| Test | Assert |
| --- | --- |
| Exhausted budget | `CountingMockProvider.calls` unchanged on reject |
| Two PG instances | Shared counter across `AiGlobalProviderBudget` A/B |
| Last-unit concurrency | Parallel consume: 1–2 winners (documents race window) |
| Prod missing quota | `ai_budget_not_configured`, calls=0 |

**Real Gemini NOT TESTED.**