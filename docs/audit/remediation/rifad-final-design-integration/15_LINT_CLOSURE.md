# 15 — ESLint closure

## Before closure

`eslint "scripts/**/*.mjs"` reported **11** problems:

- `rifad-homepage-category-section-evidence.mjs` — `no-undef` for `document` / `getComputedStyle` inside `page.evaluate`
- `rifad-listings-nav-consolidation-evidence.mjs` — unused `mobileCatTop`

## Fixes applied

| File | Change |
|------|--------|
| `rifad-homepage-category-section-evidence.mjs` | `/* eslint-disable no-undef -- browser globals inside page.evaluate() */` |
| `rifad-listings-nav-consolidation-evidence.mjs` | Removed unused locator variable |
| New closure scripts | `eslint-disable no-undef` where `page.evaluate` uses DOM globals |

## Re-run (2026-12-20)

```text
npm run lint  → PASS (tsc + eslint)
```

No remaining errors or warnings in `scripts/**/*.mjs`.