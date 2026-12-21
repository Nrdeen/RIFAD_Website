# Shared free-tier quota plan (Gemini)

**Policy:** USD **0**, billing off, cumulative session cap **80** (program-wide, no reset).

## Provider limits (owner ticket)

| SKU | RPM | TPM | RPD (shared) |
|-----|-----|-----|----------------|
| `gemini-3.5-flash-lite` | **15** | **250k** | **500** (customer + admin contingency) |
| `gemini-3.8-flash` | conservative **4** RPM (runner) | — | **18** session admin headroom (tracker) |

## Runner guard mapping

`GateB1FreeTierQuotaTracker` (`server/ai/gateB1FreeTierQuota.ts`):

- **Session:** `maxOutboundSession = 80`
- **Customer surface:** `rpd 400`, `rpm 8` (conservative vs 500 RPD)
- **Admin surface (3.8-flash primary):** `rpd 18`, `rpm 4`
- **B1-CONTINGENCY admin-on-lite:** reserves **customer** surface units so 12 admin evals do not exhaust the 3.8-flash admin RPD bucket

## Fair split (production readiness)

1. **Single key, single ledger** — all surfaces share one outbound story for Gate B1 evidence.
2. **Throttle:** `paceBeforeOutbound` enforces `minIntervalMs` (30s in closure runs) and RPM window.
3. **Stop conditions:** HTTP 429 → `RATE_LIMIT_STOP`; session/admin/customer cap → `QUOTA_CAP` (no retry storms).
4. **Prioritization (recommended B2+):** serve customer chat first; defer admin batch analytics when `remainingSession` &lt; 10 or customer RPD &gt; 80% of daily soft cap.

## After this run (2026-12-19)

| Surface | Committed | Remaining (tracker) |
|---------|-----------|---------------------|
| Session | **38** / 80 | 42 |
| Customer (incl. contingency) | **25** | 375 vs 400 soft cap |
| Admin (3.8 primary) | **13** | 5 vs 18 cap |

See `16_FINAL_CUMULATIVE_OUTBOUND_LEDGER.json`.