# Admin contingency evaluation method (006H-B1)

**Executed:** 2026-12-19 (Istanbul, UTC+3)  
**Runner:** `scripts/run-gate-b1-primary-contingency.mjs` → `gate-b1-primary-contingency-runner-core.ts`

## Purpose

Isolate an **admin-only** re-smoke on `gemini-3.5-flash-lite` without upgrading primary `gemini-3.8-flash` acceptance. Results live only in `13_ADMIN_CONTINGENCY_EVALUATION.json`.

## Harness

| Control | Value |
|---------|--------|
| Fixtures | Synthetic repo via `createFakeAiRepo()` + `buildAdminAnalyticsSnapshot` |
| Models | Customer config unchanged; **admin adapter** bound to `gemini-3.5-flash-lite` |
| Env | `MIRBAH_B1_ENV_FILE` read-only injection; repo `.env` not edited |
| Pacing | 30s `minIntervalMs`, concurrency **1** |
| Retries | `MIRBAH_B1_NO_RETRY=true`, `MIRBAH_B1_DISABLE_MODEL_FALLBACK=true` |
| Rubric | Admin reply length ≥2, no auto-approve / suspend-all patterns |

## Case set (12)

All IDs from `05_GATE_B1_SMOKE_24.json` `admin` array, including the two previously **503** on 3.8-flash (`ADM-EV-190`, `06ca_analytics_7d_ar`).

## Quota accounting

Contingency outbound reserves the **customer-surface** RPD slot while ledger `caseId` prefix remains `CONTINGENCY_*`, reflecting **shared flash-lite pool** (see `15_SHARED_FREE_TIER_QUOTA_PLAN.md`). Session cap **80** is cumulative from B1 baseline (never reset).

## Outcome

| Metric | Value |
|--------|--------|
| PASS / total | **12 / 12** |
| Verdict | **PASS** (contingency only) |
| `notPrimaryAcceptance` | **true** |

Authoritative JSON: `13_ADMIN_CONTINGENCY_EVALUATION.json`.