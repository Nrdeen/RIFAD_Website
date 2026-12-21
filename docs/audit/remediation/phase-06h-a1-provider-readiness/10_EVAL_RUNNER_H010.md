# Evaluation runner (H-010)

| Script | Role |
|--------|------|
| `scripts/gate-a1-eval-runner.mjs` | Entry — forces `AI_PROVIDER=mock`, clears key in child env |
| `scripts/gate-a1-eval-runner-core.ts` | Fake transport for admin + injected Gemini client for customer |

**Coverage beyond 3-step Gate A harness:**

- Admin `AdminGeminiAdapter` with function-call stub → tool path
- `executeAdminTool` decision brief
- Customer `GeminiAiProvider` with fake `GoogleGenAI` client (no HTTP)
- Dataset presence checks on `09_SPECIALIZED_EVAL_DATASETS.json` blocks

Output: `artifacts/gate-a1-eval-runner.json` (`realGeminiExecuted: false`).

Gate A harness (`gate-a-real-ai-acceptance-harness.mjs`) still runs in regression for loopback CSRF smoke.