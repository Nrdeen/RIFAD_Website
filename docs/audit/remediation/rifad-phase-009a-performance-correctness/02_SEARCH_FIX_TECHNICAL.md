# Search fix — DB predicates first, limit after match

## PostgreSQL

- Shared helper `server/db/listingQuerySearch.ts` → `buildSearchDocMatchClause()` (same token/LIKE rules as directory `/api/v1/listings`).
- `searchSite`: `WHERE status=Published AND active seller AND search_doc matches all tokens` → `ORDER BY featured, published` → `LIMIT SITE_SEARCH_LISTING_FETCH_LIMIT` (120).
- Hydrate only matched rows; `executeSiteSearch` refines ranking / non-listing sections.

## JSON

- Scan all published (non-suspended); **pre-filter** with `listingMatchesSearchQuery()` before `executeSiteSearch` — no RAM cap before match.
- Large JSON stores: match cost O(n) but **correct**; PG path scales via indexes on `search_doc`.

## Constants

- `SITE_SEARCH_LISTING_FETCH_LIMIT = 120` (replaces misleading 1500 pre-scan cap).
- Deprecated alias `SITE_SEARCH_PUBLISHED_SCAN_LIMIT` points to 120 for compatibility.