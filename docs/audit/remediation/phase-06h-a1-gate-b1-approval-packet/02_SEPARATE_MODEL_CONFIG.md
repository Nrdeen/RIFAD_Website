# Separate customer vs admin model IDs

## Today (code as of 006H-A1)

| Surface | Model source | Can differ from other surface? |
|---------|--------------|------------------------------|
| Customer text | Single `loadAiConfig()` → `AiConfig.model` from **`AI_MODEL`** | N/A |
| Admin text | Same `AiConfig` instance passed to `AdminAiCommandService`; adapter **does not pass `model`** to `generateContent` | **No effective split** — even if env changed, admin calls lack explicit model |
| STT/TTS | Hard-coded `DEFAULT_*` in `config.ts` | Already separate from `AI_MODEL` |

**Answer:** The product **cannot** run customer on model A and admin on model B in a supported way today. Both share one `AiConfig.model`; admin omits the `model` parameter on API requests.

## Smallest proposed config change (not implemented — proposal only)

1. Extend `loadAiConfig`: read optional **`AI_ADMIN_MODEL`** (fallback: `AI_MODEL` / existing `model`).
2. Add `adminModel: string` on `AiConfig` (or parallel field on admin service options).
3. In `AdminGeminiAdapter` (or `createAdminGeminiTransport`), pass `model: config.adminModel` on each `generateContent` request (mirror customer shape).
4. Document in `.env.example` only after owner approval — **no `.env` edit in this packet**.

No change to customer `GeminiAiProvider` candidate/fallback logic required for B1 if admin uses a single verified lite model.