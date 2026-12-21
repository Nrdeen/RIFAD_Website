# Model selection — SDK and GenerateContent (read-only)

## Dependency

| Package | Range (`package.json`) | Resolved (`package-lock.json`) |
|---------|------------------------|--------------------------------|
| `@google/genai` | `^2.4.0` | **2.32.0** |

Production runtime import: `GoogleGenAI`, `ThinkingLevel`, `Type` from `@google/genai`.

## Customer path (`GeminiAiProvider`)

- Calls `client.models.generateContent({ model, contents, config })` and `generateContentStream` with explicit **`model`** from `AiConfig.model` (env `AI_MODEL`, default `gemini-4-hydrogen`).
- Fallback candidate: `gemini-3.1-flash-lite` when default hydrogen is active and no test client override.
- `buildModelConfig`: `systemInstruction`, optional `tools`, `abortSignal`; for names starting with `gemini-4`, adds `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }`.
- STT/TTS use **separate** constants `DEFAULT_STT_MODEL` / `DEFAULT_TTS_MODEL` on dedicated `generateContent` calls — not `AI_MODEL`.

## Admin path (`AdminGeminiAdapter` + shared transport)

- Calls `transport.models.generateContent({ contents, config })` — **no `model` field** on the request object today.
- Shared client is created via `createGoogleGenAiClient(config)` (same API key as customer).
- Function declarations: `ADMIN_READ_ONLY_TOOLS` via `config.tools`.

## Gate B1 implication

Before live admin smoke, owner must reconcile **model ID** on admin requests (today: implicit/missing) with verified catalog IDs from ai.google.dev / AI Studio docs (see A1 `03_OFFICIAL_MODEL_VERIFICATION.md` — repo defaults largely **UNVERIFIED**).

Official public catalog check for Gate B1 remains **coordinator-owned** (ai.google.dev); this packet only records SDK shape compatibility.