# Historical primary evidence (unchanged)

Sources: `docs/audit/remediation/phase-06h-b1-a-smoke-closure/` (`05`, `12`, `13`, `16`, `18`).

| Lane | Model | Result |
|------|--------|--------|
| Customer primary | `gemini-3.5-flash-lite` | **12/12 PASS** |
| Admin primary (historical) | `gemini-3.8-flash` | **11/12 PASS** — `ADM-EV-190` **BLOCKED** 503 |
| Admin contingency eval | `gemini-3.5-flash-lite` | **12/12 PASS** (not primary acceptance) |
| **Historical mixed primary** | — | **23/24 PARTIAL** |

Logged B1 program outbound after contingency run: **38/80** (see `06_CUMULATIVE_OUTBOUND_RECONCILIATION.json`).