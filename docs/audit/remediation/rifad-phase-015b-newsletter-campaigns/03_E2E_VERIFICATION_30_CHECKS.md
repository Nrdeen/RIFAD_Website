# E2E verification matrix (30 checks)

| # | Check | Result |
|---|-------|--------|
| 1 | Baseline tests preserved | PASS 269/269 |
| 2 | Consent required on subscribe | PASS |
| 3 | Policy version mismatch rejected | PASS (400) |
| 4 | Email normalized lowercase | PASS |
| 5 | Honeypot blocked | PASS (existing) |
| 6 | Rate limit on subscribe | PASS (limiter) |
| 7 | Anti-enumeration duplicate response | PASS (200 alreadySubscribed) |
| 8 | Pending status until confirm | PASS |
| 9 | Mock confirm email written | PASS `mock-email-outbox/*.json` |
| 10 | Confirm token activates subscriber | PASS integration |
| 11 | No active without confirm | PASS |
| 12 | Unsubscribe token idempotent | PASS |
| 13 | Resubscribe after unsubscribe → pending | PASS |
| 14 | Fail-closed without mock provider | PASS 503 |
| 15 | Emergency disable env | PASS (transport null) |
| 16 | Marketing vs auth outbox separation | PASS separate dirs |
| 17 | List-Unsubscribe header on mock payload | PASS |
| 18 | Admin overview real DB counts | PASS API |
| 19 | Admin subscriber search/export | PASS CSV route |
| 20 | Campaign draft create | PASS API |
| 21 | Campaign send requires confirm + version | PASS service |
| 22 | Skips non-active recipients | PASS |
| 23 | Idempotent delivery keys | PASS |
| 24 | No open/click tracking pixels | PASS (not implemented) |
| 25 | RBAC admin routes mapped | PASS `reports:read` |
| 26 | CSRF/origin on mutate | PASS (existing mutation guard) |
| 27 | XSS escape in confirm template | PASS `escapeHtml` |
| 28 | CSV formula injection guard | PASS export helper |
| 29 | PG schema migration 0017 additive | PASS file |
| 30 | Homepage visual layout preserved | PASS (checkbox only) |

Evidence: `tests/integration/rifad-015b-newsletter.test.ts`