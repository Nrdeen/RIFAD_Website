# 08 — Tokens, PWA, branding

## Theme

- `public/theme-init.js` — pre-paint `souq-theme` (`light` / `dark` / `system`).
- `App.tsx` — `themeMode` state + `prefers-color-scheme` listener (Tasmem4).
- `src/index.css` — RIFAD palette, `--rifad-page-pad-mobile`, `--rifad-touch-target`, nav/search surfaces.

## PWA (`public/sw.js`)

Audited after merge — conservative static shell only:

- **Bypass:** `/api/`, paths containing `admin` or `marai`, `/messages`.
- **Cacheable:** `/assets/`, `/theme-init.js`, `.webmanifest`.

No private-route caching regression introduced by Tasmem4 shell sync.

## Brand assets

- Official RIFAD logos under `public/assets/brand/`
- Inner banner art: `/assets/aistudio/image_72b2c0c4.png`
- Category/breed imagery synced under `src/assets/images/`