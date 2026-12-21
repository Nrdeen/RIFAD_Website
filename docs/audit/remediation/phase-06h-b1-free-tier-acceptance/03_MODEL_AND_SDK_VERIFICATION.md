# Model and SDK verification (pre–real-call)

| Item | Result |
|------|--------|
| `@google/genai` | `^2.4.0` (package.json) |
| Customer SKU | `gemini-3.5-flash-lite` — listed on [Gemini models](https://ai.google.dev/gemini-api/docs/models/gemini) |
| Admin SKU | `gemini-3.8-flash` — same catalog (Dec 18 2026) |
| Repo default `AI_MODEL` | Unchanged; B1 runner overrides via isolated env |
| Fallback | Disabled for B1 (`MIRBAH_B1_DISABLE_MODEL_FALLBACK=true`) |
| Retries | Disabled for B1 (`MIRBAH_B1_NO_RETRY=true`) |

Connectivity smokes (1× customer, 1× admin minimal tokens) succeeded before the 24-case matrix.