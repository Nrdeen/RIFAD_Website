# 09 — External services: Gemini (free-tier policy)

## Approved model

- **Owner/B2 selection:** `gemini-3.5-flash-lite` (`SELECTED_FREE_TIER_TEXT_MODEL` in `server/ai/config.ts`).
- Env overrides: `AI_MODEL`, `AI_ADMIN_MODEL` — production must **not** silently upgrade to paid SKUs.

## Guards

- `providerOutboundGuard`, `gateB1FreeTierQuota`, `AI_FREE_TIER_SHARED_QUOTA`
- `MIRBAH_B1_DISABLE_MODEL_FALLBACK=true` enforced in B2 runner; mirror in prod policy
- Emergency: `MIRBAH_PROVIDER_EMERGENCY_STOP`, deprecated model list in config

## Costs

- B2 campaign: **96/200** attempts, **$0** at free tier.
- STT/TTS defaults exist (`DEFAULT_STT_MODEL`, `DEFAULT_TTS_MODEL`) — **disable or cap** unless owner approves paid features.

## Launch rule

- No silent switch to `gemini-4-hydrogen` default (`DEFAULT_AI_MODEL`) in production without explicit env + owner approval.