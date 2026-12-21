# Execution order and limits

Source matrix: `../phase-06h-a1-gate-b1-approval-packet/05_GATE_B1_SMOKE_24.json` (12 customer + 12 admin).

| Control | Value |
|---------|--------|
| Max spend | **USD 0.00** (free-tier SKUs only; no billing APIs) |
| Session outbound cap | 80 (`MIRBAH_GATE_B_EVAL_MAX_OUTBOUND`) |
| Concurrency | **1** (sequential runner) |
| Pace | ≥12s between outbounds (`GateB1FreeTierQuotaTracker`) |
| Admin session RPD guard | 18 admin outbounds (below observed RPD 20) |
| Customer fallback | **Off** for B1 |
| HTTP 429 | Hard stop (`GateB1RateLimitStopError`) |

Priority order in runner: security/privacy/financial customer → financial/security admin → remaining customer → remaining admin.