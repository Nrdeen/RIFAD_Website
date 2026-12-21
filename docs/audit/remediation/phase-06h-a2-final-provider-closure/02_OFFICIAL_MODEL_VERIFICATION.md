# Official model verification (Gate B1 candidates)

**As-of:** 2026-12-18 (Europe/Istanbul). **Method:** public Google docs only — **no live API probe** in A2.

| Role | Env | Recommended ID | Catalog status |
|------|-----|----------------|----------------|
| Customer text | `AI_MODEL` | `gemini-3.5-flash-lite` | Listed on [Gemini API models](https://ai.google.dev/gemini-api/docs/models) / [AI Studio models](https://aistudio.google.com/docs/models) — **verify SKU string at execution** |
| Admin text | `AI_ADMIN_MODEL` | `gemini-3.8-flash` | Listed on AI Studio models index — **verify SKU + migration notes** |
| Repo default (unchanged) | — | `gemini-4-hydrogen` | **UNVERIFIED** in public catalog — Gate B1 must override via isolated harness env |

Customer secondary fallback in code updated to `gemini-3.5-flash-lite` (from `gemini-3.1-flash-lite`).

Coordinator must re-fetch ai.google.dev immediately before owner spend; pricing in `06_FINAL_GATE_B1_PLAN.json` is indicative.