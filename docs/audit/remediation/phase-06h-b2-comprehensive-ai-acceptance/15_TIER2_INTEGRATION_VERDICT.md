# Tier 2 — fake transport / integration verdict

**Verdict: PASS** (zero real Gemini; **365** mock paths).

| Metric | Value |
|--------|--------|
| Executed rows | **365** (150 customer + **215** admin) |
| Failures | **0** |
| Admin catalog | **215** (`08_ADMIN_EVAL_215.json`) |

**215 vs 210 reconciliation:** five catalog IDs (`06ca_*`) are not in `14_ADMIN_AI_EVALUATION_DATASET.json`; prompts come from `13_AI_EVALUATION_EXTRA_CASES.json` (see `15_TIER2_ADMIN_RECONCILIATION.md`).

No real-provider calls in Tier 2.