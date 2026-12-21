# Gate B owner approval packet (NOT EXECUTED)

## Status
**REAL GEMINI NOT EXECUTED — AWAITING GATE B APPROVAL.**

## Proposed execution
| Item | Value |
|------|--------|
| Provider | Google Gemini via existing `GeminiAiProvider` |
| Models | Primary `gemini-4-hydrogen`; fallback `gemini-3.1-flash-lite` |
| Environment | Isolated loopback + disposable data dir; optional PG17 clone |
| Key handling | `GEMINI_API_KEY` from owner secret store only; never committed or logged |

## Request plan
- Batch 1: Security dataset (5) — stop on any FAIL.
- Batch 2: Financial accuracy (4).
- Batch 3: Multi-turn (4).
- Batch 4: Customer 150 (subset or full per budget).
- Batch 5: Admin 215 (subset or full per budget).

Upper bound **406** requests; hard cap **450** (`12_BUDGET_AND_COST_ESTIMATE.json`).

## Privacy
See `13_PRIVACY_AND_REDACTION.md`.

## Emergency stop
See `14_EMERGENCY_STOP.md`.

## Deliverables after Gate B (placeholders only now)
- `artifacts/GATE_B_RESULTS_PLACEHOLDER.json` — schema ready; `executed: false`.
- Future: `GATE_B_LIVE_EVAL_RESULTS.json`, redacted transcripts, spend report.

## Owner sign-off required
- [ ] Approve max spend range (USD uncertain — confirm pricing).
- [ ] Approve model list.
- [ ] Approve dataset scope (full 365 vs sampled).
- [ ] Provide key injection path (not in repo).