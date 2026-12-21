# RIFAD-010 targeted closure (§2)

## 1 Listing routes

- **Canonical:** `/listings/:id` in router, sitemap, share URLs (`buildListingShareUrl` fixed).
- **Legacy:** `/listing/:id` → **301** to `/listings/:id` (server); client `parseUrlToRoute` still accepts `/listing`.
- **Tests:** `tests/unit/listing-share-url.test.ts`, `tests/integration/crawler-privacy.test.ts`.

## 2 Crawler safety

- Crawler shell only after `getListingById(..., null)` + `Published` check.
- `X-Seo-Crawler` / bot UA **does not** authorize admin APIs (401/403).
- No session cookie read in crawler path.

## 3 A11y

- Skip link + `#main-content` (010).
- Axe not installed; keyboard/skip documented; items appended to `rifad-phase-010-seo-accessibility/14_VISUAL_ACCESSIBILITY_OWNER_REVIEW.md`.

## 4 Still outstanding

See `26_REMAINING_PRODUCTION_BLOCKERS.md` (APP_URL, M/L load, production indexing, visual a11y).