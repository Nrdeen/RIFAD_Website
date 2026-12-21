# §6 — Route ↔ screenshot mapping

**Harness:** isolated JSON store + dynamic `APP_PORT` (see `06_SYNTHETIC_CAPTURE_HARNESS.md`).  
**Machine manifest:** `artifacts/route-screenshot-mapping.json` (26 captures).

| Route | Locales | Viewports | Auth | Ticket folder |
|-------|---------|-----------|------|---------------|
| `/` | ar, en | 1920, 1366, 768, 390, 360 | — | — |
| `/breeders` | ar, en | all five | — | `screenshots/tickets/UX-001/` (subset) |
| `/listings` | ar | 1920, 390 | — | — |
| `/login` | ar | 1920, 390 | — | — |
| `/dashboard/my-listings` | ar | 1920 | seller (synthetic register) | — |
| `/admin/overview` | ar | 1920 | admin (`0593100100`) | — |

**Paths:** each capture → `screenshots/viewport/{id}.png` + `screenshots/fullpage/{id}.png` where `id = {viewport}_{locale}_{slug}`.

**Out of scope for this matrix (NOT CAPTURED — backlog 08C):** calculator suite, occasions variants, messages drawer open-state, EN on dashboards, seller profile deep-link.

**Wait strategy:** `networkidle` (45s cap) + `document.fonts.ready` — no fixed sleeps.