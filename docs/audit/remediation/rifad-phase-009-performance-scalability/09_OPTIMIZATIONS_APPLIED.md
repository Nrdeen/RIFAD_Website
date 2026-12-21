# Optimizations applied (evidence-based)

| Change | Rationale | Visual impact |
|--------|-----------|---------------|
| `SITE_SEARCH_PUBLISHED_SCAN_LIMIT` (1500) in `server/siteSearch.ts` | 009A F2 — unbounded published scan | **None** |
| PG `searchSite` query `ORDER BY` + `LIMIT` | Matches cap server-side | **None** |
| JSON `searchSite` published filter + sort + slice | Parity for JSON backend | **None** |
| `drizzle/0013_rifad009_listings_status_published_idx.sql` | Feed/status sort path (isolated apply) | **None** |

**Not applied (recommendation only):** HTTP response compression middleware (new dependency); admin chart bundle split (would need UX retest).