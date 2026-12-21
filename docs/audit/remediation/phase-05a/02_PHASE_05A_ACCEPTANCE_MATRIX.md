# Phase 05A — MIRBAH-006 acceptance matrix

| Req ID | Requirement | Code / config | Tests | Runtime evidence |
| --- | --- | --- | --- | --- |
| SEC-AI-01-guest | Block guest costly AI in production policy | `allowGuestAi`, `assertGuestAllowed` | `sec-ai-phase05a` HTTP 401, unit | Playwright `prod_guest` + status `login_required` |
| SEC-AI-01-quota | Shared per-user/day + burst | `AiUsageLimiter` + `RateLimitStore` | phase3 + sec-ai-phase05(a) | PG17: 87/0 skip |
| SEC-AI-01-global | Global provider daily cap | `AI_GLOBAL_DAILY_PROVIDER_QUOTA`, `AiGlobalProviderBudget` | `sec-ai-phase05a` mock call count | `08` verification JSON |
| SEC-AI-01-budget-missing | No Gemini prod without global budget | `requiresConfiguredGlobalProviderBudget()` | `sec-ai-phase05a` `ai_budget_not_configured` | — |
| SEC-AI-01-no-mem-prod | No silent in-memory limits in prod boot | `requireSharedStore` | constructor guard | server.ts wires `rateLimitStore` |
| PR-05-tools | Read-only marketplace tools | `geminiProvider` allowlist | unit ai-assistant | inventory phase-05 `12` |
| PR-05-no-admin | No commission/admin via AI | static inventory | — | PASS |
| Key server-only | `GEMINI_API_KEY` not in client | `loadAiConfig`, `/status` | bundle canary test | typecheck api types |
| IDOR | Conversation/attachment owner | `conversationsStore`, `attachments` | unit + integration | PASS |
| Injection / XSS | Input guard + SafeMarkdown | `guardrails`, `SafeMarkdown` | sec-ai-phase05a | Playwright renders text |
| Emergency off | `AI_ASSISTANT_ENABLED=false` | `service.prepareTurn` | unit (phase 05) | PASS |
| No mock in prod | `resolveProviderMode` | config + integration test | `production refuses silent mock` | mode `unconfigured` |
| Regression 03C/04A/05 | Financial/auth unchanged | — | rehearsal scripts | exit 0 in 01 |
| Data integrity | Live `data/` untouched | manifest 09/10 | hash match | PASS |