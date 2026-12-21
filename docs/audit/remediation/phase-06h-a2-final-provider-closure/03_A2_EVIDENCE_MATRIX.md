# A2 evidence matrix (closes A1 gaps)

Source tests: `tests/integration/phase06h-a2-final-provider-closure.test.ts` (+ A1 file retained).

| Mandatory area | A2 status | Evidence |
|----------------|-----------|----------|
| Admin routing / HTTP | **Closed** | `admin /api/v1/admin/ai/chat` with auth stub + fake transport |
| Customer routing / HTTP | **Closed** | `/api/v1/ai/chat` with injected `GeminiAiProvider` |
| No silent mock (admin) | **Closed** | A1 test retained |
| Model on admin requests | **Closed** | Assert `model: gemini-3.8-flash` on each call |
| `AI_MODEL` / `AI_ADMIN_MODEL` split | **Closed** | Config unit test |
| Tools admin round-trip | **Closed** | HTTP chat with function-call + second turn |
| Customer tools | **Closed** | Existing `phase06ba-gemini-adapter.test.ts` (7 tools) |
| Stream | **Closed** | `/api/v1/ai/chat/stream` SSE fake chunks |
| Retry | **Closed** | 503 then success |
| Fallback | **Closed** | Primary quota error → secondary model (fake) |
| Budget exhaust | **Closed** | `MIRBAH_GATE_B_EVAL_MAX_OUTBOUND=1` |
| Emergency stop stream+sync | **Closed** | Guard blocks `generateContent` and `generateContentStream` |
| Live Gemini | **N/A** | Gate B1 only |

**Remaining:** real provider behavior, token usage billing, STT/TTS live SKUs — **Gate B1**.