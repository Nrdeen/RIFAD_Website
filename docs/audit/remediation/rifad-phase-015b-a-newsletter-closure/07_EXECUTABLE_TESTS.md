# Executable tests

| Suite | Covers |
|-------|--------|
| `tests/integration/rifad-015b-newsletter.test.ts` | Consent, double opt-in, GET unsub preview + POST unsub, fail-closed transport |
| `tests/integration/rifad-015b-a-newsletter-closure.test.ts` | Riyadh parse, worker queue send, webhook dedup |

**Count:** 272/272 full `npm test` (PG + JSON harness per project config).

Prior 30-check matrix: `../rifad-phase-015b-newsletter-campaigns/03_E2E_VERIFICATION_30_CHECKS.md` — still valid; checks 12/24 extended by POST unsub.