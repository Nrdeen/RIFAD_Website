# Gate B2 evaluation plan (documentation only — not executed)

## Objective

Expand beyond B1 24-smoke matrix using **synthetic fixtures only** and **free-tier quota discipline** after owner accepts selected `gemini-3.5-flash-lite` config.

## Datasets

| Set | Reuse | Notes |
|-----|--------|--------|
| Customer 150 | `07_CUSTOMER_EVAL_150.json` (A1 packet) | Sample subset per outbound budget |
| Admin AI | `14_ADMIN_AI_EVALUATION_DATASET.json` | Read-only tool cases |

## Outbound / quota estimates

| Pool | Limit | B2 planning |
|------|--------|-------------|
| B1 ledger cap | 80 session (historical) | **Do not reset** — assume **44** conservative used |
| Operational shared | 450/day global | Budget ≤ **50** new real calls/day for eval until owner extends |
| RPM / TPM | 12 / 200k | Fake-transport tier for bulk; real tier for spot-check |

## Execution tiers (future)

1. **Fake transport** — full rubric automation (no provider spend).
2. **Replay** — ledger-replay from B1 JSON.
3. **Forward real** — owner-authorized windows only; concurrency **1**.

## Limitations

- No billing / paid models / auto-fallback.
- 503/429 stops run; no retry storms.
- Admin/customer isolation and RBAC unchanged.

## Entry criteria

- This acceptance **PASS** (`10_ACCEPTANCE_VERDICTS.json`).
- Owner explicit **B2 authorize** ticket (separate from 006J).