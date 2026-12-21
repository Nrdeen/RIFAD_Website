# Admin provider unavailability (5 cases)

| Case id | B1 failure | B1-A rerun |
|---------|------------|------------|
| ADM-EV-008 | HTTP 503 high demand | **BLOCKED** — HTTP 429 rate-limit stop (no further admin calls) |
| 06ca_commissions_financial_ar | 503 | **BLOCKED** — skipped after rate-limit stop |
| ADM-EV-010 | 503 | **BLOCKED** — skipped |
| ADM-EV-190 | 503 | **BLOCKED** — skipped |
| 06ca_analytics_7d_ar | 503 | **BLOCKED** — skipped |

**Classification:** `BLOCKED_PROVIDER_UNAVAILABLE` (503) / `RATE_LIMIT_STOP` (429). No model switch, no prompt churn, no retry storms.

**Action:** Re-queue admin-only reruns when `gemini-3.8-flash` free-tier quota cools (respect cumulative 80 cap and admin RPD ≤18 per session guard).