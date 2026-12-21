# Provider budget accounting (H-002)

`server/ai/gateBEvaluationBudgetController.ts` implements **request-unit** reservation (not token accounting).

| Env | Default | Effect |
|-----|---------|--------|
| `MIRBAH_GATE_B_EVAL_BUDGET_ENABLED` | off | When not `true`, `reserve()` still appends ledger entries on commit but does not cap |
| `MIRBAH_GATE_B_EVAL_MAX_OUTBOUND` | 500 | Max committed+reserved outbound calls when eval budget enabled |

Outbound kinds: `generateContent`, `generateContentStream`, `retry`, `fallback`, `tool_followup`, `stt`, `tts`, `admin_generateContent`.

`server/ai/geminiSharedTransport.ts` and customer client wrap call `guard.beforeOutbound()` immediately before provider invocation; commit/abort on success/failure.

Existing production quota: `AI_GLOBAL_DAILY_PROVIDER_QUOTA` → `AiGlobalProviderBudget` (unchanged, separate from Gate B eval cap).