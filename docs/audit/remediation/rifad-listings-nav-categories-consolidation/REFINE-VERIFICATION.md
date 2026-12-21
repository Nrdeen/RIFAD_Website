# RIFAD — Refine consolidated Listings mega menu

**Scope:** `src/components/Header.tsx`, `src/index.css` (`.mm--listings` + grouped sidebar only). Consolidation unchanged — no standalone الفئات/Categories nav item.

## Sidebar (AR: right / EN: mirrored)

Two groups with muted-gold headings (`mm__tab-group-label`) and subtle divider:

1. **تصفح السوق** / Browse the market — جميع الإعلانات, حسب الغرض, المناسبات والمواسم  
2. **فئات الحيوانات** / Animal categories — sheep, goats, camels, cattle, breeding males (+ breed links in center column)

Removed **تصفح سريع** tab; unique shortcuts (verified listings, breeds index, post listing) live under **جميع الإعلانات**.

## Visual

- Compact tab/row heights (~36px) via `.mm--listings`
- Target panel height ~300–360px (`max-height: min(360px, …)`)
- 3-column layout unchanged (tabs | content | image)

## Images

- Market tabs: listings hero, heritage market arch, occasions photo
- **cat_cattle:** beef cattle photo
- **cat_breeding:** Najdi sheep (breeding sire visual)

## A11y

- Language toggle: `aria-label` includes visible **EN** / **ع** prefix (fixes EN `label-content-name-mismatch`)
- Targeted axe `#header` (color-contrast off): see `screenshots/capture-meta.json` after refine run

## Quality gates

| Gate | Result |
|------|--------|
| `npm run lint:typecheck` | PASS |
| `npm run build` | PASS |
| `npm test` | **275 / 275** |

## Screenshots (3002)

`screenshots/refine-desktop-listings-mega-{ar,en}-1280.png`  
`screenshots/refine-mobile-listings-expanded-{ar,en}-390.png`

Prior consolidation captures remain as `after-*` / `before-*` in the same folder.