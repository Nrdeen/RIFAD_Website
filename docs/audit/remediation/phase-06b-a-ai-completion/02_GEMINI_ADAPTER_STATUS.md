# Gemini adapter status (006B-A)

- **Declarations:** `server/ai/geminiToolDeclarations.ts` — all 7 tools aligned with `tools/registry.ts`.
- **Orchestration:** `GeminiAiProvider.executeFunctionCalls` invokes shared `marketplaceTools` executors (same as mock context path).
- **Auth gating:** `getAccountSummary` only in bundle when `isAuthenticated`; runtime rejects without `viewerUserId`.
- **Tests:** `tests/integration/phase06ba-gemini-adapter.test.ts` stubs `client.models.generateContent` (mocked transport).