# A1 evidence matrix (5 integration tests)

Source: `tests/integration/phase06h-a1-provider-readiness.test.ts`  
Runner supplement: `scripts/gate-a1-eval-runner-core.ts` (not integration tests).

| Mandatory area | A1 integration | Runner | Gap |
|----------------|----------------|--------|-----|
| Admin routing / fake transport | **Partial** — `AdminAiCommandService.chat` with injected transport | Admin adapter stub | No HTTP `/admin/ai` route |
| Customer routing | — | Fake `GeminiAiProvider` client | **No** customer service / route test |
| No silent mock (admin) | **Yes** — `AdminAiConfigurationError` without transport | — | Customer silent mock not asserted here |
| Provider outbound calls (live) | **No** — by design | Fake only | Gate B1 required |
| Tools (admin) | — | `executeAdminTool` smoke | **No** integration through adapter/tool round-trip |
| Stream | **No** | — | **Gap** |
| Retry / fallback | **No** | — | Customer logic in `geminiProvider.ts` untested in A1 |
| Budget reservation | **Yes** — unit on `GateBEvaluationBudgetController` | — | Not through wrapped transport |
| Emergency stop | **Yes** — flag + stop file via `createProviderOutboundGuard` | — | Not E2E server boot |
| Runner breadth | — | Customer+admin+datasets | Not counted as integration tests |

**Honest summary:** A1 proves **admin config fail-fast**, **one admin chat turn** on fake transport, and **budget/stop primitives**. It does **not** prove customer live path, streaming, retry/fallback, or full tool orchestration under guard. Gate B1 smoke must cover those risks operationally.