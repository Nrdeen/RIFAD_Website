# RIFAD — Consolidate Categories into Listings Navigation

**Repo:** `saudiproje-main` (canonical)  
**Scope:** Header / primary nav only (`src/components/Header.tsx`)  
**Owner preview:** `http://127.0.0.1:3002` left running (unchanged `.env`)

## Summary

Standalone **الفئات / Categories** was removed from desktop and mobile primary nav. Livestock categories (sheep, goats, camels, cattle, breeding males, breed links, images) now live inside the **الإعلانات / Listings** mega menu via merged `listingsMenuConfig` (editorial listings tabs + `SAUDI_CATEGORY_TREE` tabs). Mobile category accordion nests under the expanded Listings drawer section. Category routes, APIs, DB, SEO, and homepage sections are untouched.

## Desktop nav order (AR / EN)

الرئيسية — الإعلانات — المربون — أدواتنا — باقاتنا — من نحن — تواصل معنا  
Home — Listings — Breeders — Our tools — Packages — About — Contact

## Changed files

| File | Change |
|------|--------|
| `src/components/Header.tsx` | Nav consolidation (desktop + mobile) |
| `scripts/rifad-listings-nav-consolidation-evidence.mjs` | Playwright capture helper (isolated port) |
| `docs/audit/remediation/rifad-listings-nav-categories-consolidation/*` | This note + screenshots |

## Tests

- `npm run lint:typecheck` — pass  
- `npm test` — **275 / 275** pass (no test changes)

## Targeted verification

| Check | Result |
|-------|--------|
| No top-level **الفئات** / **Categories** button in `.souq-desktop-nav` | Pass (`capture-meta.json`: 0) |
| No standalone mobile **الفئات** accordion row | Pass (0) |
| Listings mega menu open (desktop 1280) AR + EN | Screenshots |
| Listings drawer expanded with category section (mobile 390) AR + EN | Screenshots |
| Keyboard Escape closes desktop mega after focus | Exercised in capture script |
| axe on `#header` (color-contrast disabled) | AR: 0; EN: 1 pre-existing `label-content-name-mismatch` on header shell |

## Screenshots

**Before** (pre-change baseline from Phase 015A public home captures — nav showed standalone Categories):

- `screenshots/before-desktop-nav-ar-1280.png`
- `screenshots/before-desktop-nav-en-1280.png`
- `screenshots/before-mobile-nav-ar-390.png`
- `screenshots/before-mobile-nav-en-390.png`

**After** (isolated server `http://127.0.0.1:3099`, `DATA_DIR=data-evidence-3099`):

- `screenshots/after-desktop-listings-mega-{ar,en}-1280.png`
- `screenshots/after-mobile-listings-expanded-{ar,en}-390.png`
- `screenshots/capture-meta.json`

Re-run after captures: `APP_BASE_URL=http://127.0.0.1:3099 node scripts/rifad-listings-nav-consolidation-evidence.mjs`

## A11y notes

- Mega menu triggers retain `aria-expanded`, `aria-controls`, and `aria-current` when route-active.
- Category rows in mobile drawer use `aria-expanded` on branch toggles.
- Escape dismisses open desktop panel (existing header behavior preserved).
- No new axe violations on header shell in targeted run.

## Rollback reference

Pre-change header logic archived at `docs/audit/remediation/rifad-logo-unified-visual-trial/rollback-snapshots/pre-unified-trial/Header.tsx` (standalone `categories` mega menu).