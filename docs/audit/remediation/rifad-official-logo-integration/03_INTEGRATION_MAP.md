# Integration map

| Surface | Component | Mechanism |
|---------|-----------|-----------|
| Navbar desktop/mobile | `Header.tsx` | `BrandLogo` in `.souq-brand-mark` |
| Footer | `Footer.tsx` | `BrandLogo` in brand button |
| Auth login/register | `AuthView.tsx` | `BrandLogo` auth variant above title |
| Admin login | `AdminLoginPortal.tsx` | `BrandLogo` auth variant |
| Admin dashboard sidebar | `MaraiAdminShell.tsx` | `BrandLogo` icon in sidebar brand row |
| User dashboard | `Header` (global shell) | Same navbar logo on `/dashboard/*` |
| Route loader | `App.tsx` `PageFallback` | `BrandLogo` loader |
| About / policy mock phone | `KnowledgePolicyViews.tsx` | `BrandLogo` |
| Favicon / PWA | `index.html`, `site.webmanifest` | Brand PNG paths |
| Config | `src/lib/brand.ts` | `BRAND_LOGO` constants |
| Central component | `src/components/BrandLogo.tsx` | PNG/WebP `<picture>` |