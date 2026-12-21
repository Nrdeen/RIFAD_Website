# Shared transport and outbound guard

`geminiSharedTransport.ts`:

- `createGoogleGenAiClient` — shared factory (`clientOverride` for tests)
- `createAdminGeminiTransport` — admin surface, `admin_generateContent` kind
- `wrapCustomerGeminiClient` — Proxy over `models.generateContent` / `generateContentStream`

`providerOutboundGuard.ts` composes `GateBEvaluationBudgetController` with emergency stop callback.

Every wrapped outbound call: `beforeOutbound` → API → `commit()` or `abort()` on throw.