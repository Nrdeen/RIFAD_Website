# 06 — External services: email & newsletter

## Code paths

- `server/newsletter/service.ts`, `sendWorker.ts`, `emailTransport.ts`
- Templates: `server/newsletter/brandTemplate.ts` (unified logo header)
- Admin routes under `/api/v1/admin/newsletter/*`

## Transport

- Resolved by `resolveMarketingEmailTransport` — configure provider via env (SMTP/API keys — see `10`).
- **No real sends** in this planning phase.

## Verification status

| Check | Status |
|-------|--------|
| Integration tests | `rifad-015b-newsletter.test.ts`, closure tests **PASS** in 275 suite |
| Overview 500 regression | `rifad-015b-final-overview-regression.test.ts` |
| E2E journey (synthetic) | `rifad-015b-final-e2e-journey.test.ts` |
| Load/perf at scale | `04_OVERVIEW_PERF.json` — isolated PG, **not** production SMTP throughput proof |
| **Remaining** | Owner **production SMTP/domain** choice, bounce webhook in prod, deliverability monitoring |

## Newsletter performance

- Admin overview endpoints showed low p95 on isolated harness — **do not overclaim** bulk campaign throughput without staging test with real provider rate limits.