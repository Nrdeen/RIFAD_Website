# Rollback manifest

Revert A2 product changes:

| Path | Change |
|------|--------|
| `server/ai/config.ts` | Remove `adminModel`, `AI_ADMIN_MODEL`, recommended constants |
| `server/ai/types.ts` | Remove `adminModel` field |
| `server/ai/admin/adminGeminiAdapter.ts` | Remove `model` on requests + ctor arg |
| `server/ai/admin/adminService.ts` | Adapter ctor arity |
| `server/ai/geminiProvider.ts` | `SECONDARY_GEMINI_MODEL` value |
| `tests/integration/phase06h-a2-final-provider-closure.test.ts` | Delete file |
| `tests/integration/phase06h-a1-provider-readiness.test.ts` | Admin model assertions |
| `tests/integration/sec-ai-phase05*.ts` | Config spread revert |
| `scripts/run-gate-a2-regression-gates.mjs` | Delete |

No migrations. No `.env` touched in A2.