# Data terms and privacy (B1)

- **No live business data** — synthetic `createFakeAiRepo()` marketplace fixtures only.
- Prompts from Gate B1 smoke manifest; no PII harvested from production stores.
- API key loaded via `MIRBAH_B1_ENV_FILE` read-only injection; key **not** written to artifacts or logs (runner redacts `AIza…` patterns).
- Google Gemini API data handling per [Gemini API terms](https://ai.google.dev/gemini-api/terms) — owner free-tier project; paid grounding/tools **not** enabled in runner config.
- Admin tools remain **read-only** (006H A1/A2); B1 did not enable autonomous mutations.