# Cumulative policy and ledger

- **Cap:** 80 outbound units across B1 + B1-A (**not reset** on restart).
- **Hydration:** `GateB1FreeTierQuotaTracker.hydratePriorLedger()` loads B1 `06_OUTBOUND_ACCOUNTING.json` before B1-A reruns.
- **Env:** `MIRBAH_B1_ENV_FILE` only; repo `.env` never edited.
- **Guards:** `MIRBAH_GATE_B_EVAL_*`, `MIRBAH_B1_DISABLE_MODEL_FALLBACK`, `MIRBAH_B1_NO_RETRY` unchanged from B1.

| Milestone | Session outbound |
|-----------|------------------|
| B1 end | 19 |
| B1-A end | **21** (+2 customer reruns) |
| Remaining | **61** |