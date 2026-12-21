# Build and visual inspection

## Build (design clone)

| Step | Result |
|------|--------|
| `npm install --legacy-peer-deps` | **OK** (default install errored on peer conflict) |
| `npm run build` | **OK** — Vite 8.4.4, `dist/` produced (~959 kB JS) |
| `npm run lint` (`tsc --noEmit`) | **OK** |
| Preview server | `npx vite --config preview/vite.config.ts` → **127.0.0.1:5199** |
| `node preview/verify-sections.mjs` | **13/13** sections HTTP 200 |

## Screenshots (2026-12-18)

Captured from live preview (Playwright from original repo tooling); **not** committed to design remote.

| File | Section | Locale |
|------|---------|--------|
| `overview_ar_1920.png` | overview | ar |
| `overview_en_1920.png` | overview | en |
| `ai-command_*` | ai-command | ar/en |
| `intelligent-reports_*` | intelligent-reports | ar/en |
| `moderation_*` | moderation | ar/en |
| `commissions_*` | commissions | ar/en |

Path: `artifacts/screenshots/` under this deliverable folder.

## Visual notes

- Enterprise card/shell styling (`mirbah-card`, marai shell) — denser analytics on overview vs original.
- RTL (`lang=ar`) and LTR (`lang=en`) query params both render.
- Mobile/tablet viewports **not** fully matrixed in PRE (desktop 1920 only for artifact set).