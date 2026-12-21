# Official model verification (H-004)

**Method:** Public Google documentation URLs only — **no authenticated API probe** in this phase.  
**As-of date (doc fetch):** 2026-12-18 (Europe/Istanbul).

## Repo-configured identifiers

| Surface | Config key / constant | Value in repo | Catalog status |
|---------|------------------------|---------------|----------------|
| Customer + admin text | `AI_MODEL` / `DEFAULT_AI_MODEL` | `gemini-4-hydrogen` | **UNVERIFIED** — not listed on [Models — Gemini API](https://aistudio.google.com/docs/models) (2026-12-18) |
| Customer fallback | `SECONDARY_GEMINI_MODEL` | `gemini-3.1-flash-lite` | **UNVERIFIED** — verify before Gate B |
| STT | `DEFAULT_STT_MODEL` | `gemini-3.5-transcribe` | **UNVERIFIED** — STT catalog separate from text |
| TTS | `DEFAULT_TTS_MODEL` | `gemini-3.8-flash-lite-tts` | **UNVERIFIED** — compare to documented TTS endpoints (e.g. `gemini-2.5-flash-preview-tts`) |

## Public catalog references (verified naming pattern only)

| Google-published model ID | Reference | Notes |
|-----------------------------|-----------|--------|
| `gemini-2.5-flash` | [AI Studio model page](https://aistudio.google.com/docs/models/gemini-2.5-flash) | Documented as deprecated/routed; not used as repo default |
| `gemini-2.5-flash-lite` | [Models index](https://aistudio.google.com/docs/models) | Listed in 2.5 family |
| `gemini-3.5-flash-lite` | [Models index](https://aistudio.google.com/docs/models) | Documented replacement for some 2.5 Flash traffic |

## Policy

- **No silent model swap** in product code during A1.
- Gate B owner must reconcile **UNVERIFIED** repo defaults with live AI Studio model picker before spend.
- STT/TTS must be verified on speech-specific docs, not assumed from text model IDs.