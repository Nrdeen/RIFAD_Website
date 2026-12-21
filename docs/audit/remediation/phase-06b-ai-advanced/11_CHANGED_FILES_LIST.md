# Changed and new files (006B)

## Server / AI

- `server/ai/knowledge/platformKnowledge.v1.json` (new)
- `server/ai/knowledge/ragLexical.ts` (new)
- `server/ai/tools/registry.ts` (new)
- `server/ai/conversationContext.ts` (new)
- `server/ai/structuredResponse.ts` (new)
- `server/ai/types.ts`
- `server/ai/marketplaceTools.ts`
- `server/ai/service.ts`
- `server/ai/systemPrompt.ts`
- `server/ai/mockProvider.ts`

## Tests

- `tests/unit/ai-rag-lexical.test.ts` (new)
- `tests/unit/ai-structured-response.test.ts` (new)
- `tests/integration/phase06b-ai-advanced.test.ts` (new)

## Scripts / audit

- `scripts/generate-phase06b-eval-dataset.mjs` (new)
- `docs/audit/remediation/phase-06b-ai-advanced/**` (deliverables, rollback, harness, screenshots)

## Rollback tree

- `docs/audit/remediation/phase-06b-ai-advanced/rollback-pre-edit/server/ai/` (pre-edit snapshot)
- `docs/audit/remediation/phase-06b-ai-advanced/rollback-pre-edit/AiAssistantWidget.tsx`

## Not modified (optional follow-up)

- `server/ai/geminiProvider.ts` — wire new function declarations for live Gemini
- `src/components/AiAssistantWidget.tsx` — optional richer `structured` rendering