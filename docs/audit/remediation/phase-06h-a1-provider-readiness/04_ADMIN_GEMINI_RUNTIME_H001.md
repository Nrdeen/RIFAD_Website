# Admin Gemini runtime (H-001)

## Wiring

- `server.ts` builds `createProviderOutboundGuard(aiConfig, dataDir)` and passes the guard into `AiAssistantService`.
- When `geminiApiKey` is present and provider is not mock, `createAdminGeminiTransport(aiConfig, guard)` is passed to `AdminAiCommandService` as `geminiTransport`.
- Transport init failure surfaces as `AdminAiConfigurationError` (startup) — **not** a silent fallback to mock.

## Provider selection (`AdminAiCommandService`)

1. Explicit `opts.provider` (tests)
2. `mock` or missing key → `AdminMockAiProvider`
3. Key + gemini/auto → requires `opts.geminiTransport` → `AdminGeminiAdapter`
4. Otherwise → `AdminAiConfigurationError`

## Tests

`tests/integration/phase06h-a1-provider-readiness.test.ts` — fake `AdminGeminiTransport` only; asserts `provider: 'gemini'` on chat response.