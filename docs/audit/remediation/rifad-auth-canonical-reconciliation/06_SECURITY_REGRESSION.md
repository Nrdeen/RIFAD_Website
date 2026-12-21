# Security Regression

Verified **unchanged** by automated suite (266 tests) and code review scope:

- RBAC / admin enterprise / MFA flows
- Session + CSRF + rate limiting + enumeration-safe register ack
- Postgres fail-closed config tests
- Commission, AI budgets/quotas, privacy export matrix
- 11 Account Center routes present
- B2 Gemini evaluation ledger/checkpoint — **not modified**; no live Gemini calls

**New hardening:** phone lookup key bridging reduces auth bypass via format mismatch; E.164 injection guard on client normalize.