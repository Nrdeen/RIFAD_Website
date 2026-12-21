# Phase 04 — Changelog and rollback

## Added

- `server/financial/saleCompletion.ts` — amount/channel validation.
- `server/financial/commissionOutcome.ts` — unified commission outcome.
- `tests/unit/sale-completion.test.ts`
- `tests/integration/sec-com-regression.test.ts`
- `docs/audit/remediation/phase-04/*`

## Changed

- `server/repositories/jsonRepository.ts` — SEC-COM-01/02, centralized outcome.
- `server/repositories/postgresRepository.ts` — parity.
- `src/lib/site-customization.ts` — promo banner wording.

## Rollback

1. See `rollback-pre-edit/ROLLBACK_FILE_LIST.txt`.
2. Delete new `server/financial/*` and new tests.
3. Restore repository files from VCS snapshot or pre-phase backup.
4. Re-run `npm test` (expect prior 42/2 without SEC-COM tests).

No deploy rollback required (no deploy performed).