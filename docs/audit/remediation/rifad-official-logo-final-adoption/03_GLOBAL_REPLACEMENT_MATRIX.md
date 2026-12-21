# 03 — Global replacement matrix

SSoT: `src/lib/brand.ts` (`BRAND_LOGO`) + `src/components/BrandLogo.tsx`.

| Surface | Variant | Asset mode | Duplicate wordmark removed |
|---------|---------|------------|----------------------------|
| Header | `header` | Horizontal srcset 256/384/512 | Yes (`souq-brand-title` branch gone) |
| Footer | `footer` | Horizontal 384 | Yes (unified in backing pill) |
| Auth / admin login | `auth` | Horizontal 512 | Yes (alt on image only) |
| Page loader | `loader` | Symbol 128 | N/A (compact) |
| Admin sidebar | `icon` / `footer` | Symbol when collapsed; horizontal when open | Yes |
| UAC phone mock | `auth` | Horizontal | Yes |
| Newsletter wrapper | `BRAND_LOGO.png256` img | Horizontal | Yes |
| Admin PDF banner | `BRAND_LOGO.png256` embed | Horizontal | Yes |
| Admin XLSX header | `BRAND_LOGO.png256` embed | Horizontal | Yes |
| Favicon/PWA | symbol derivatives | Symbol | N/A |

**Header visual parity:** `src/index.css` rules moved from `data-rifad-logo-trial='unified'` to permanent `.souq-header .souq-brand*` (same pixel rules).

**Not replaced (by design)**

- AI assistant titles (“مساعد رِفاد”) — product copy, no raster lockup beside logo
- Category / breed imagery
- `public/assets/brand/trial/**` — retained as archive only (no `src` imports)