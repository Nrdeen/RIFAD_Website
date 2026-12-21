# 01 — Logo inventory (before adoption)

## Official paths (pre-change)

| Asset | Role | Issue |
|-------|------|--------|
| `public/assets/brand/rifad-official-logo-master.png` | SSoT | **Square/circular legacy** — not unified horizontal |
| `rifad-official-logo-{128,256,512}.{png,webp}` | UI raster | Derived from legacy master |
| `favicon-*`, `apple-touch-icon-180`, `pwa-512` | PWA | Squeezed from square master |
| `public/assets/footer/brand-crest.png` | Orphan | **Unused** circular crest in repo |

## Trial (owner-approved header on :3002)

| Asset | Role |
|-------|------|
| `public/assets/brand/trial/rifad-logo-unified-trimmed.png` | **Approved unified horizontal** |
| `rifad-logo-unified-{256,384,512,640}.{png,webp}` | Header srcset |
| `HEADER_LOGO_TRIAL_ACTIVE` + `BRAND_LOGO_TRIAL` | Runtime fork in `brand.ts` / `BrandLogo.tsx` |

## In-app placements (before)

| Location | Component | Before behavior |
|----------|-----------|-----------------|
| Header | `Header.tsx` | Trial unified OR legacy mark + separate `souq-brand-title` |
| Footer | `Footer.tsx` | `variant="footer"` square + separate `footerBrand` text |
| Auth / admin login | `AuthView`, `AdminLoginPortal` | Square 48×48 legacy raster |
| Loader | `App.tsx` | Legacy square |
| Admin sidebar | `MaraiAdminShell.tsx` | Symbol + separate **رِفاد** text |
| UAC mock phone | `KnowledgePolicyViews.tsx` | Square + separate wordmark |
| Newsletter HTML | `brandTemplate.ts` | Text-only header |
| Admin PDF/XLSX | `reportGenerators.ts` | Plain **RIFAD** text in banner |

## Explicitly out of scope (unchanged)

- Homepage category sprite sheet (`Luxury_Farm_Animal_Badge_Collection`)
- Mega-menu breed photography
- `AiAssistantWidget` decorative copy (no raster wordmark lockup)
- MIRBAH env identifiers / audit ticket codes