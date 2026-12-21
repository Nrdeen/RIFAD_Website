# Search regression investigation (SITE_SEARCH 1500 cap)

## Finding — **confirmed regression**

RIFAD-009 introduced `SITE_SEARCH_PUBLISHED_SCAN_LIMIT=1500` with **newest-first `LIMIT` before token matching**:

```2477:2482:server/repositories/postgresRepository.ts (pre-009A)
.orderBy(desc(publishedAt…))
.limit(1500)  // then executeSiteSearch() filtered in memory
```

Effect: any **Published** listing older than the 1500-newest window could not appear in `/api/v1/search` even when `search_doc` / title contained the query.

## Proof (API, JSON backend)

1. Seeded **1600** filler published listings + **1 legacy** listing dated **−365d** with unique marker `زخز009أفريد` / `rifad009a-legacy-needle` (`tests/helpers/siteSearchBulkSeed.ts`).
2. Called **`GET /api/v1/search?q=…`** on isolated harness (not port 3002).
3. **Before fix:** legacy id absent when window truncated first.
4. **After 009A fix:** legacy `lst_rifad009_legacy_needle` returned — see `tests/integration/site-search-api-correctness.test.ts` (204-suite).

## Semantics preserved

- Ranking still via `executeSiteSearch` (featured → title token match → recency).
- Only published + active-seller listings considered.
- Response shape unchanged (top 6 listing cards in payload).