# Regression and guards

| Check | Result |
|-------|--------|
| `npm test` (PG17 isolated) | **184/184** pass (+1 unit test for B1 quota tracker) |
| 006I admin UI | **Not modified** |
| `.env` in repo | **Not edited** (injection only) |
| A1/A2 guards | `GateBEvaluationBudgetController`, emergency stop, `providerOutboundGuard` reused |
| B1 additions | `gateB1FreeTierQuota.ts`; env-gated `geminiProvider` fallback/retry skips |

Code touched for B1 (rollback): `server/ai/gateB1FreeTierQuota.ts`, `server/ai/geminiProvider.ts` (env flags), `scripts/gate-b1-free-tier-runner-core.ts`, `scripts/run-gate-b1-free-tier-acceptance.mjs`, `tests/unit/gate-b1-free-tier-quota.test.ts`.