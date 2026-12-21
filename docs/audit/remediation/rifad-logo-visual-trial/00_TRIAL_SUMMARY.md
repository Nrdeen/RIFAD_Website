# RIFAD Logo Visual Trial — Summary

**Status:** Temporary trial only — **not** final logo approval.  
**Project:** `C:\Users\nrdan\Desktop\saudiproje-main`  
**Date:** 2026-12-19 (Istanbul time)

## What changed

| Area | Change |
|------|--------|
| Assets | Trial PNG/WebP under `public/assets/brand/trial/` (alpha trim only: 1024² → 878×901) |
| `src/lib/brand.ts` | `HEADER_LOGO_TRIAL_ACTIVE = true`, `BRAND_LOGO_TRIAL` paths |
| `src/components/BrandLogo.tsx` | Header variant uses trial raster when flag on |
| `src/components/Header.tsx` | `data-rifad-logo-trial="header"` on `<header>` |
| `src/index.css` | Responsive trial mark sizes (scoped to data attribute) |
| Footer / auth / admin | **Unchanged** — still official `BRAND_LOGO` |

Arabic wordmark (`رِفاد` / `souq-brand-title`) unchanged beside mark.

## Size checklist (header mark box)

| Target | Viewport width | Screenshot | Measured | Result |
|--------|----------------|------------|----------|--------|
| 40px mobile | 360 | `screenshots/header-logo-mobile-40-vw360.png` | 40px | **PASS** |
| 48px mobile | 390 | `screenshots/header-logo-mobile-48-vw390.png` | 48px | **PASS** |
| 56px desktop | 768 | `screenshots/header-logo-desktop-56-vw768.png` | 56px | **PASS** |
| 64px desktop | 1024 | `screenshots/header-logo-desktop-64-vw1024.png` | 64px | **PASS** |
| 72px desktop | 1280 | `screenshots/header-logo-desktop-72-vw1280.png` | 72px | **PASS** |
| 72px wide | 1920 | `screenshots/header-logo-desktop-72-wide-vw1920.png` | 72px | **PASS** |

Capture server: `http://127.0.0.1:3095` (`APP_PORT=3095`). Owner port **3002 not stopped**.

## Rollback (one step)

1. Set `HEADER_LOGO_TRIAL_ACTIVE = false` in `src/lib/brand.ts`.
2. Optional: delete trial-only CSS block at end of `src/index.css` (flag off ignores trial assets).

Official production files **not overwritten**. Backup + hashes:  
`rollback-snapshots/pre-trial-official-brand/` and `02_ROLLBACK_MANIFEST.json`.

## Processing

- Source copy: `rifad-logo-trial-source.png` (Project store upload)
- Script: `python scripts/rifad-logo-trial-process.py`
- Metadata: `01_IMAGE_PROCESSING.json`

No git commit / push / deploy.