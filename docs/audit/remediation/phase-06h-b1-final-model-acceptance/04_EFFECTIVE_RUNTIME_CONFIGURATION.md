# Effective runtime configuration (no `.env` edit)

Document injection for Desktop / hosted environments (read-only file or process env).

## Selected free-tier text models

```env
AI_PROVIDER=gemini
AI_MODEL=gemini-3.5-flash-lite
AI_ADMIN_MODEL=gemini-3.5-flash-lite
GEMINI_API_KEY=<owner secret — not in repo>
```

Code defaults when unset in dev: `DEFAULT_AI_MODEL` remains `gemini-4-hydrogen` for non–free-tier dev; owner production path uses explicit env above.

Recommended constants in `server/ai/config.ts`:

- `SELECTED_FREE_TIER_TEXT_MODEL` / `RECOMMENDED_*` → `gemini-3.5-flash-lite`
- `HISTORICAL_B1_ADMIN_TEXT_MODEL` → `gemini-3.8-flash` (evidence only)

## Shared quota (operational)

```env
AI_FREE_TIER_SHARED_QUOTA=true
AI_GLOBAL_DAILY_PROVIDER_QUOTA=450
AI_SHARED_DAILY_GLOBAL=450
AI_SHARED_DAILY_CUSTOMER=370
AI_SHARED_DAILY_ADMIN=80
AI_SHARED_DAILY_HEADROOM=50
AI_SHARED_RPM=12
AI_SHARED_TPM=200000
```

Module: `server/ai/sharedFreeTierQuota.ts` + `createSharedFreeTierQuotaTracker(dataDir)`.

## B1 evaluation guards (unchanged)

```env
MIRBAH_GATE_B_EVAL_BUDGET_ENABLED=true
MIRBAH_GATE_B_EVAL_MAX_OUTBOUND=80
MIRBAH_B1_DISABLE_MODEL_FALLBACK=true
MIRBAH_B1_NO_RETRY=true
```

Use `MIRBAH_B1_ENV_FILE` pointing at an external `.env` for runners — never mutate committed `.env`.

## Verification probe (2026-12-19, read-only)

Desktop repo `.env` was parsed **without logging secrets**: `AI_MODEL` / `AI_ADMIN_MODEL` are **unset**, so `loadAiConfig()` resolves to `gemini-4-hydrogen` until the overrides above are injected at runtime. **This blocks selected lite in production** until deployment env applies this document — not a B1 evidence regression.