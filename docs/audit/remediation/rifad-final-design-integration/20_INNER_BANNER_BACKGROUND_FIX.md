# 20 — Shared inner-page banner background fix

**Executed:** 2026-12-20 (Europe/Istanbul)  
**Scope:** `InnerPageBanner` light-mode background only (shared internal routes).

## Owner design status

Tasmem4 integration is **owner-approved in full**, except the prior **white-behind-silhouettes** defect on the shared inner-page banner. That defect is **resolved** in this change. No other Tasmem4 visuals were modified.

## Asset (Tasmem4 source of truth)

| Role | Path |
|------|------|
| **Light-mode full artwork** | `public/assets/aistudio/image_72b2c0c4.png` |
| Source repo | `Tasmem4` → `public/assets/aistudio/image_72b2c0c4.png` (SHA256 `72B2C0C4…BF1BF3`, identical in prod tree) |
| Dark mode (unchanged) | `src/assets/images/inner_banner_dark_1797775949509.jpg` |

## Before → after

| Aspect | Before (bug) | After |
|--------|----------------|-------|
| Light background | `bg-[var(--color-surface-warm)]` (could read **white** / mismatched cream) | `bg-[#FAF6F0]` fallback + **full PNG** |
| Artwork delivery | Cropped sprite from PNG with **mask/feather** + duplicate SVG gold curve | Single `<img>` — **`object-cover object-left-bottom`**, no masks, no SVG overlay in light mode |
| Silhouettes | Feathered crop → visible **white halos** behind animals | Animals sit on painted cream from **original asset** |

**Not changed:** homepage hero, marketplace banner, breeders hero, titles/descriptions/spacing, dark-mode banner layer.

## Visual verification (isolated `/pricing`)

Screenshots: `artifacts/inner-banner-fix/`

- `mobile-ar.png` (390×844)
- `tablet-ar.png` (768×1024)
- `desktop-en.png` (1280×800)

## Regression

| Gate | Result |
|------|--------|
| `npm test` | **292 / 292** |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| Dynamic routes | **56 pass**, **0 skip** (was 48 pass / **8 skip** on listing detail — fixed harness + `listings[]` API key) |

### Playwright skip → pass

| Probe | Before | After |
|-------|--------|-------|
| `listing-detail` (×8 matrix cells) | skip `no_published_listings_in_seed` | **pass** (`lst_synth_published_harness` in `seedSyntheticJsonStore` only) |

## Code touch list

- `src/components/InnerPageBanner.tsx`
- `tests/helpers/isolatedMirbahHarness.ts` (synthetic published listing)
- `scripts/rifad-final-design-dynamic-routes.mjs` (`listings` response shape)
- `tests/unit/rifad-final-design-integration-closure.test.ts`, `tests/unit/site-search.test.ts`

## CMS handoff (ready — do not implement here)

Site customization and inner banners are already centralized via `InnerPageBanner` + existing `siteCustomization` plumbing. **CMS can swap** the light artwork by replacing `public/assets/aistudio/image_72b2c0c4.png` (or a future CMS URL wired into the same constant) without per-route CSS. **No CMS build was started** in this task.