# Phase 04 — Concurrency and Playwright evidence

## Two-instance rate limit (PG)

Test: `tests/integration/phase3-postgres.test.ts` — `SEC-RATE-01 postgres rate limit shared across limiter instances`.

- Requires disposable `DATABASE_URL`.
- **Status this run:** SKIP without harness (documented in `03_PHASE_04_SECURITY_TEST_RESULTS.md`).

## JSON store lock (2 instances)

Covered by existing `tests/unit/phase3b-store-lock.test.ts` — **PASS** in `npm test`.

## Playwright financial flows

- Dynamic port pattern: `tests/helpers/isolatedMirbahHarness.ts`, `scripts/run-phase03-verification.mjs`.
- **Phase 04:** no new `playwright-*-financial*.mjs`; API regression used instead.

## Evidence files

| File | Content |
| --- | --- |
| `phase03c-rehearsal-regression.json` | Full 03C rehearsal after commission changes |
| `08_PHASE_04_DATA_INTEGRITY_MANIFEST.before.json` | Pre-work live `data/` hashes |
| `08_PHASE_04_DATA_INTEGRITY_MANIFEST.json` | Post-work (unchanged live hashes) |