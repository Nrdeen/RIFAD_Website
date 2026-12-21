# Ledger-verified truth (B2 campaign — final segment 5)

**Source:** `artifacts/b2-campaign-ledger.json` (never reset).

## Segment 5 gate (2026-12-20 UTC)

| Check | Result |
|-------|--------|
| UTC rolled | **Yes** — `2026-12-20` (was `2026-12-19` @ 50/50) |
| Model overlay | `gemini-3.5-flash-lite`, `AI_FREE_TIER_SHARED_QUOTA=true` |
| Preflight connectivity | Skipped (`MIRBAH_B2_SKIP_PREFLIGHT=true`) — ledger preserved |

## Outbound accounting

| Metric | Value |
|--------|--------|
| **Campaign total** | **96 / 200** |
| **UTC day `2026-12-20`** | **46 / 50** (4 remaining today) |
| **Segment 5 new outbounds** | **46** (50 → 96 lifetime) |
| Spend | **USD 0.00** |

Run notes: transient **EPERM** on ledger atomic rename after chain 6; ledger **89** entries persisted; resume completed chains **007–008** (+ **ADM-EV-010** checkpoint reconcile) with **7** additional outbounds → **96** total.

## Tier completion (final)

| Tier | Required | Done | Verdict |
|------|----------|------|---------|
| 1 | 365 | **365** | PASS |
| 2 | 365 | **365** | PASS |
| 3 customer | 40 | **40 PASS** | PASS |
| 3 admin | 24 | **24 PASS** | PASS |
| 3 chains | 8 | **8 PASS** | PASS |
| **Tier 3 scored** | **72** | **72/72 PASS** | **PASS** |

Checkpoint: all customer IDs, all `admin:*` manifest IDs, all `chain:B2-CHAIN-*`.

## Historical segment gates

- Segments 3–4: **0** outbounds (UTC `2026-12-19` exhausted).
- Segment 5: execution on **`2026-12-20`**.