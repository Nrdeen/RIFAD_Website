# Owner binding decisions (006H B1 closure)

| Decision | Value |
|----------|--------|
| Customer text model | `gemini-3.5-flash-lite` (`AI_MODEL`) |
| Admin text model | `gemini-3.5-flash-lite` (`AI_ADMIN_MODEL`) |
| Billing / USD | **$0.00** — no paid usage |
| Automatic model fallback | **Disabled** for B1 (`MIRBAH_B1_DISABLE_MODEL_FALLBACK`) |
| Repo `.env` | **Not edited** — overrides documented in `04_EFFECTIVE_RUNTIME_CONFIGURATION.md` |
| Historical `gemini-3.8-flash` admin primary | Preserved in closure artifacts (`02`) |
| Assistant isolation | Prompts, tools, auth, persistence, analytics **unchanged** |