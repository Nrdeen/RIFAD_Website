# TypeScript error register (resolved)

| File | Code | Cause | Fix |
|------|------|-------|-----|
| `scripts/run-phase06c-admin-eval.ts` | TS2322 | `v.error` optional | `v.error ?? 'guardrail_rejected'` |
| `scripts/run-phase06ca-admin-eval.ts` | TS2353/2322 | `dataDir` on AiConfig spread | Third ctor arg `{ dataDir }` |
| `tests/integration/phase06c*.test.ts` | TS2353 | same | Third ctor arg |
| `reportGenerators.ts` | TS2345 | Node 22 Buffer vs exceljs | `arrayBuffer` slice load |
| `reportService.ts` | TS2322 | `Partial` period on detail | `jobPeriodRequest()` normalizer |

**After:** `npm run lint:typecheck` exit **0** (`raw-logs/03_TYPECHECK_AFTER.txt`).