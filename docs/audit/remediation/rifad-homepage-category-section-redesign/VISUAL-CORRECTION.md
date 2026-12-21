# Homepage category section — mandatory visual correction

**Status:** Implemented for owner review — **not** self-declared accepted.

## Restored artwork

- Original badge sheet: `/assets/aistudio/Luxury_Farm_Animal_Badge_Collection_ab4fc651.png`
- Rendering via `ShowcaseArchVisual` + `BADGE_CENTERS` (same as pre-redesign rectangular cards)
- Photographic / mega-menu images **removed**

## Layout corrections

| Spec | Applied |
|------|---------|
| Circle desktop | **156px** (150–160 band), fixed — no viewport scaling above 1024px |
| Row max-width | **1280px** centered |
| Title / count | 21–22px / 15–16px |
| Eyebrow | Cream pill + `LayoutGrid` + gold border |
| CTA | **300×50px**, brown + gold border + flanking lines |

## Evidence (port 3002)

`screenshots/corrected-home-categories-{ar,en}-vw{390,1280,1440,1920}.png`

Compare against owner reference image and pre-redesign `before-*` captures.

## Regression

- `npm test`: **275 / 275**
- Filters, counts, `HOME_CATEGORY_ORDER` unchanged

## Changed files (this correction)

- `src/components/HomeCategoriesSection.tsx`
- `src/index.css`