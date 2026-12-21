# Separate model implementation

## Config (`server/ai/config.ts`)

- `AI_MODEL` → `AiConfig.model`
- `AI_ADMIN_MODEL` → `AiConfig.adminModel` (falls back to `model` when unset)
- Constants documented: `RECOMMENDED_CUSTOMER_TEXT_MODEL`, `RECOMMENDED_ADMIN_TEXT_MODEL`

## Admin (`AdminGeminiAdapter`)

Both `generateContent` calls include `model: this.model` from `config.adminModel`.

## Customer (`GeminiAiProvider`)

Unchanged selection via `config.model`; shared API key via `createGoogleGenAiClient`.

## Isolated test pattern (no `.env` edit)

```text
AI_MODEL=gemini-3.5-flash-lite
AI_ADMIN_MODEL=gemini-3.8-flash
AI_PROVIDER=gemini
GEMINI_API_KEY=<fake in tests only>
```