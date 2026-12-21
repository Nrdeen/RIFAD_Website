# Phase 06A — Architecture inventory (prioritized)

| Area | Modules | Debt / note |
| --- | --- | --- |
| Auth/session | `server/auth/*` | Postgres rate limits (03C) — keep |
| Listings/commission | `server/repositories/*`, `commission.ts` | SEC-COM covered by tests |
| AI | `server/ai/*` | Mock/Gemini guardrails; global budget (05A) |
| Storage | JSON + Postgres repositories | OCI target Postgres |
| Client | `src/` + Vite | RTL i18n |
| Harness | `scripts/pg17-isolated-harness.mjs`, phase `run-*` | ESLint-covered in 06A |
| Legacy nested | `finalproje/` | Duplicate admin/xlsx — **isolate** from root CI |

**06A code changes:** harness lint fixes only; no server/business refactors beyond Phase 05A `acceptedOfferRow` preserved.