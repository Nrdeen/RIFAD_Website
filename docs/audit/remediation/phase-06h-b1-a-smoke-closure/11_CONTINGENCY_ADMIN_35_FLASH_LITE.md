# Contingency proposal — admin `gemini-3.5-flash-lite` (document only)

**Status:** **EXECUTED** 2026-12-19 as isolated eval — see `13_ADMIN_CONTINGENCY_EVALUATION.json`, `14_CONTINGENCY_EVALUATION_METHOD.md`. Still **not** primary acceptance; `notPrimaryAcceptance: true`.

## Trigger

Two admin smokes remain **BLOCKED** on `gemini-3.8-flash` with **503 UNAVAILABLE** after B1-FINAL (`ADM-EV-190`, `06ca_analytics_7d_ar`). Customer surface already validated on `gemini-3.5-flash-lite`.

## Proposed isolated harness (if approved)

| Item | Value |
|------|--------|
| Scope | **2 cases only**; no customer rerun |
| Env | `AI_ADMIN_MODEL=gemini-3.5-flash-lite` in `MIRBAH_B1_ENV_FILE` injection only |
| Cap | Same cumulative **80** ledger (continue from **25**) |
| Acceptance | Document as **admin-SKU contingency**, not full 3.8 parity |

## Risks

- Tool-calling quality / latency may differ from 3.8-flash.
- Free-tier RPD/RPM still apply; must not assume billing.

## B2 recommendation

Defer Gate B2 until either (a) 3.8-flash quota window clears for 2 reruns, or (b) owner approves contingency run above.