# AI / Gate B2 regression

Mocks only; ledger/checkpoint unchanged.

| Area | Evidence |
|------|----------|
| SEC-AI-01 atomic PG quota | `tests/unit/rate-limit-pg-atomic.test.ts`, `sec-ai-phase05.test.ts` |
| Shared rate-limit store | `PostgresRateLimitStore.incrementCounter` |
| Privacy gate / outbound | Phase 05–06 test suites in full `npm test` |
| Admin vs customer AI | `adminAi` routers + integration tests |

**261/261** full suite pass includes all AI regression tests from prior phases.