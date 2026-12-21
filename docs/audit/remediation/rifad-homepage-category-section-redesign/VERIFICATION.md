# RIFAD — Homepage category section redesign

**Component:** `src/components/HomeCategoriesSection.tsx` (+ layout styles in `src/index.css`)  
**Section id:** `#categories` — single instance on homepage (no duplicate).

## Design

- White background, max-width **1440px**, vertical padding **40–48px**
- Copy from site customization defaults: **تصنيفات السوق السعودي** / **تصفح حسب السلالة والتخصص** (+ EN strings in component)
- Five circular medallions (RTL order): الأغنام, الماعز, الإبل, الأبقار, فحول الإنتاج
- Photo art aligned with Header mega menu; cattle = beef image; breeding = Najdi sire photo
- Listing counts from `publishedListings` (`formatArabicListingCount`) — never hardcoded
- CTA **استعرض جميع الإعلانات** / Browse all listings → existing `onBrowseAll` → marketplace default filters

Removed: horizontal cards, arrow chips, heavy card shadows, badge-sheet row layout.

## Responsive

- Desktop: 5-column row
- ≤1024px: 3 + 2 centered row (6-column grid)
- Medallion size `clamp(108px … 160px)`

## Quality gates

| Gate | Result |
|------|--------|
| `npm run lint:typecheck` | PASS |
| `npm run build` | PASS |
| `npm test` | **275 / 275** |

## Screenshots

`screenshots/before-home-categories-{ar,en}-vw{360…1920}.png`  
`screenshots/after-home-categories-{ar,en}-vw{360…1920}.png`  

Capture: `APP_BASE_URL=http://127.0.0.1:3002 node scripts/rifad-homepage-category-section-evidence.mjs`  
Before replay: `HOME_CAT_CAPTURE_PHASE=before`

## Link smoke (Playwright)

`HOME_CAT_TEST_LINKS=1` → `screenshots/link-check.json` (5 category tiles + browse-all).

## Unchanged

Category IDs, `filterPatch`, routes, DB/APIs, other homepage sections, Header, newsletter/admin files.