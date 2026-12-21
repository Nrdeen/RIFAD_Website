# 06B-A evidence corrections (§3 pre-work)

Reclassified public eval semantics:

| Issue | Correction |
|-------|------------|
| Injection prompts in non-security categories | Count as **PASS** when guardrails reject |
| `calculator_route` misc prompts | Run through mock `AiAssistantService`, not KB-only gate |
| Live Gemini tool-loop cases | Mark **BLOCKED_REAL_PROVIDER** when `expectMock: false` |

Corrected public results remain in `../phase-06b-a-ai-completion/08_AI_EVALUATION_CASE_RESULTS.json` (150 PASS after runner fix).

Customer Playwright matrix: extended via `../phase-06b-a-ai-completion/scripts/run-phase06ba-playwright.mjs` (360–1920 AR/EN, structured + listing cards).