# HTTP E2E and transport (fake only)

| Route | Test |
|-------|------|
| `POST /api/v1/ai/chat` | Guest chat, provider `gemini`, mock HTTP client |
| `POST /api/v1/ai/chat/stream` | SSE body contains streamed tokens |
| `POST /api/v1/admin/ai/chat` | Admin auth stub; tool orchestration 2+ outbound |

Guard path: `wrapCustomerGeminiClient` + `createAdminGeminiTransport` still use `providerOutboundGuard` at server boot (A1 wiring unchanged).

Runner: `scripts/run-gate-a2-regression-gates.mjs` → `08_VERIFICATION_RESULTS.json`.