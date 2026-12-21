# Shared free-tier quota — application integration evidence

**Date:** 2026-12-19 (Istanbul, UTC+3)  
**Policy:** Fake transport only — **no real Gemini** in this verification.

## Wiring

| Path | Mechanism |
|------|-----------|
| `server.ts` | `createProviderOutboundGuard(aiConfig, dataDir)` |
| Customer chat / stream | `wrapCustomerGeminiClient` → `guard.beforeOutbound('customer', …)` |
| Admin chat / tools | `createAdminGeminiTransport` → same guard |
| Shared tracker | Enabled when `AI_FREE_TIER_SHARED_QUOTA=true` → `guard.sharedQuota` |

`beforeOutbound` order: **emergency stop** → **shared reserve (counts immediately)** → Gate B eval budget slot (commit on success).

## Integration tests

`tests/integration/phase06h-b2-shared-quota-integration.test.ts`:

1. Customer HTTP `/api/v1/ai/chat` — `customerOutbound` + `globalOutbound` = 1  
2. Admin `AdminAiCommandService.chat` with tool round-trip — `adminOutbound` ≥ 2 (follow-ups counted)  
3. Upstream failure after reserve — shared ledger **still** committed  
4. `MIRBAH_PROVIDER_EMERGENCY_STOP` — **zero** shared units  
5. `AI_SHARED_DAILY_GLOBAL=1` — second call throws `SharedFreeTierQuotaExceededError`

Unit coverage remains in `tests/unit/shared-free-tier-quota.test.ts`.

## Endpoints / separate guards

| Surface | Shared pool | Notes |
|---------|-------------|--------|
| Customer `generateContent` / stream | Yes (when flag on) | Via guard wrap |
| Admin `admin_generateContent` | Yes | Tool follow-ups = multiple `beforeOutbound` units |
| STT / TTS | **Not** wrapped by shared guard in this pass | Still behind `AiGlobalProviderBudget` + usage limiter; document for B2 packet |
| Mock provider | No Gemini outbound | N/A |

## Persistence

State file: `{dataDir}/shared-free-tier-quota-state.json` (atomic write + rename). Verified in unit test restart hydration.

## Availability copy

`quotaUnavailableMessage('ar' | 'en')` in `sharedFreeTierQuota.ts` — use at HTTP mapping layer when `SharedFreeTierQuotaExceededError` surfaces (B2 hardening item).