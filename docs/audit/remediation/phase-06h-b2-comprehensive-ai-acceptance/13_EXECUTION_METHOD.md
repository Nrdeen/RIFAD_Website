# Execution method

1. **Env injection** (read-only): `MIRBAH_B1_ENV_FILE` → desktop `.env`; runner forces lite models + shared quota flags (no committed `.env` edit).
2. **Preflight** (`02`): API key, model boundary tap, B2 limits **200/50**, regression baseline.
3. **Tier 1:** Deterministic catalog for 150 + 215 IDs (no real-model quality claim).
4. **Tier 2:** Mock provider path through `gatherMarketplaceContext` + system instruction build (zero Gemini).
5. **Tier 3:** Real Gemini with outbound guard, B2 ledger, pacing (12s customer / 30s admin), checkpoint file for resume.
6. **Stop rules:** HTTP 429/503, B2 daily/lifetime caps — persist ledger + checkpoint before exit.

**Commands**

```powershell
$env:MIRBAH_B1_ENV_FILE = "C:\Users\nrdan\Desktop\saudiproje-main\.env"
node scripts/run-gate-b2-comprehensive.mjs
```