# Homepage category section — compact sizing (spacing only)

**Scope:** Sizing and spacing only. `ShowcaseArchVisual` + Luxury Farm sprite, frames, order, counts, filters, eyebrow pill, and white background unchanged.

**Preview:** `http://127.0.0.1:3002`  
**Tests:** `npm run lint:typecheck` + `npm test` → **275 / 275**

## Before → after (computed, AR, `#categories` bounding box)

| Viewport | Metric | Before (corrected) | After (compact) |
|----------|--------|--------------------|-----------------|
| **1280+** | Circle (medallion) | 156×156px | **116×116px** |
| **1280+** | Showcase row width | 1280px | **1050px** |
| **1280+** | Heading font-size | ~22–28px (mixed classes) | **32px** |
| **1280+** | Title / count | 22 / 16px | **19 / 14px** (count weight 400) |
| **1280+** | CTA | 300×50px | **250×42px** |
| **1280+** | Section height | ~520px (estimated from prior layout) | **410px** |
| **390** | Circle | 100×100px | **88×88px** |
| **390** | Section height | — | **582px** (3+2 grid) |

Full machine-readable metrics: `screenshots/computed-dimensions.json`.

## Evidence screenshots

- `screenshots/compact-home-categories-{ar,en}-vw{390,1280,1440,1920}.png`
- `screenshots/compact-dims-ar-vw{390,1280,1440,1920}.png` (section crop + metrics pass)

## CSS / TS changes

- `src/index.css` — `.rifad-home-categories` grid **1050px**, gaps **10px**, medallion **116/104/88px**, typography and CTA line lengths
- `src/components/HomeCategoriesSection.tsx` — `py-6`, `mt-5` / `mt-6` spacing, `home-cat-main-heading`, CTA **250×42**

Desktop section height **410px** is slightly above the **340–380px** band because the cream eyebrow and subtitle lines were kept per preserve list; circles and row meet the 110–120px / 1050px targets.