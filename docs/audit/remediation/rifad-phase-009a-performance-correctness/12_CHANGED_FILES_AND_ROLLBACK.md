# Changed files & rollback

| File | Change |
|------|--------|
| `server/db/listingQuerySearch.ts` | **new** — search_doc SQL predicates |
| `server/siteSearch.ts` | fetch limit constant + docs |
| `server/repositories/postgresRepository.ts` | predicate-first `searchSite` |
| `server/repositories/jsonRepository.ts` | match-before-hydrate |
| `tests/helpers/siteSearchBulkSeed.ts` | **new** stress seed |
| `tests/helpers/isolatedMirbahHarness.ts` | `afterDataDirReady` hook |
| `tests/integration/site-search-api-correctness.test.ts` | **new** |
| `tests/unit/listing-query-search.test.ts` | **new** |
| `scripts/rifad-009a-measure-core.ts` | **new** lab harness |

## Rollback

1. Revert repository `searchSite` to RIFAD-009 capped scan (not recommended).
2. Remove new test files if desired.
3. Drop `listingQuerySearch.ts` and PG-only usage.

No commit in this ticket.