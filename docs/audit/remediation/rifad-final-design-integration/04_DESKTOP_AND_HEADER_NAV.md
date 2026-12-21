# 04 — Desktop, header, and navigation

Integrated from Tasmem4 (see handover §2):

- **Header.tsx** — compact mega menus, utility controls (`38×38`), fullscreen mobile search sheet (`100dvh`, safe-area), mobile drawer with **Preferences** (language + theme `light`/`dark`/`system`).
- **index.css** — mobile util dropdown hiding; `z-index: 60` when mobile panel open above bottom nav.
- **MobileBottomNav.tsx** — five-tab shell, marketplace labels preserved for 016B tests.
- **HeroSearch.tsx** / desktop hero layers — Tasmem4 responsive framing and artwork paths.

Desktop mega menu heights, gold accent hovers, and official `BrandLogo` light/dark swap behavior match Tasmem4 reference. Production auth/session hooks in Header unchanged at API layer.