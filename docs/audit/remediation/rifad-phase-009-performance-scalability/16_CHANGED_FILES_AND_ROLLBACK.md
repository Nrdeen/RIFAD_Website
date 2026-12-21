# Changed files & rollback

## Snapshot

Pre-change behavior documented in `02_009A_DISCOVERY_AUDIT.json` (F2 full-table site search).

## Files touched

| File | Change |
|------|--------|
| `server/siteSearch.ts` | `SITE_SEARCH_PUBLISHED_SCAN_LIMIT` constant |
| `server/repositories/postgresRepository.ts` | bounded published query in `searchSite` |
| `server/repositories/jsonRepository.ts` | published sort/slice in `searchSite` |
| `drizzle/0013_rifad009_listings_status_published_idx.sql` | additive index (isolated) |
| `scripts/rifad-009-measure-core.ts` | measurement harness (no prod effect) |

## Rollback

1. Revert the three server files to prior `searchSite` implementations (remove limit/import).
2. Do not apply `0013` on production PG; drop index on isolated DB if applied.
3. Delete optional `scripts/rifad-009-measure-core.ts` if undesired.

No git commit in this ticket; use IDE local history or zip snapshot.