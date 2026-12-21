# Changed files (B1-A scope)

| File | Change |
|------|--------|
| `server/ai/geminiProvider.ts` | Response text extraction, tool synthesis fallback, graceful empty-body handling; B1 env flags (prior) |
| `server/ai/gateB1FreeTierQuota.ts` | `hydratePriorLedger()` for cumulative cap |
| `scripts/gate-b1-a-closure-runner-core.ts` | B1-A targeted rerun |
| `scripts/run-gate-b1-a-smoke-closure.mjs` | Wrapper |
| `scripts/gate-b1-free-tier-runner-core.ts` | TypeScript eligibility typing (no behavior change) |
| `tests/integration/phase06h-b1-a-smoke-closure.test.ts` | Customer path regression tests |

| `scripts/gate-b1-final-admin-closure-core.ts` | B1-FINAL 5-admin rerun |
| `scripts/run-gate-b1-final-admin-closure.mjs` | Wrapper |

| `scripts/gate-b1-primary-contingency-runner-core.ts` | PRIMARY-FINAL (2 cases) + contingency 12 admin; shared lite quota accounting; quota/429 safe paths |
| `scripts/run-gate-b1-primary-contingency.mjs` | Wrapper |

Contingency uses **runtime** `AI_ADMIN_MODEL=gemini-3.5-flash-lite` injection only — **not** production fallback. No `.env` edits, no 006I files. Regression **186** not re-run (runner-only delta this batch).