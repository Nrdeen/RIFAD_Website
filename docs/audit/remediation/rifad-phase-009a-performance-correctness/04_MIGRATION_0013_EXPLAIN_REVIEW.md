# Migration 0013 review

**File:** `drizzle/0013_rifad009_listings_status_published_idx.sql`  
**Index:** `listings_status_published_at_idx ON (status, published_at DESC, id)`

## Isolated PG17 evidence

- Index present alongside `listings_status_created_idx`.
- Feed-style query `ORDER BY is_featured DESC, published_at DESC LIMIT 120` → **Index Scan** `listings_filters_idx` on empty/small DB, execution **~0.2ms**.
- Site-search predicate query uses `search_doc LIKE` → benefits from existing `listings_search_doc_trgm_idx` (0001).

## Overhead

- Additive `IF NOT EXISTS`; one extra btree on published sort paths.
- Rollback: `DROP INDEX IF EXISTS listings_status_published_at_idx;`

## Verdict

**KEEP** — low-risk additive index; complements predicate-first site search.