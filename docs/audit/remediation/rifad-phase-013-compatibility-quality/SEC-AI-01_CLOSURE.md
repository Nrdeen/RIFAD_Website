# SEC-AI-01 closure (RIFAD-013 Part A)

## Root cause
Guest daily AI quota on PostgreSQL used non-atomic read-modify-write in `AiUsageLimiter` and `AiGlobalProviderBudget`. Under full-suite ordering, cross-test bucket state could expose races; production risk was concurrent consumes on shared `rate_limit_buckets`.

## Fix
- `PostgresRateLimitStore.incrementCounter()` — single-statement upsert/increment.
- `incrementRateLimitCounter()` helper; AI limiters enforce `count > limit` after increment.
- Pre-test bucket cleanup in `sec-ai-phase05.test.ts`.
- Regression: `tests/unit/rate-limit-pg-atomic.test.ts`.

## Verification
- `npm test`: **247/247 pass** (includes new atomic + 013B tests).
- Mock providers only; no `.env` changes.