# 09 — Visual verification

Goal: prove the approved Tasmem4 public UI is **unchanged** when no owner CMS publication exists, while the CMS admin hub is reachable and documented separately.

## Method

`scripts/rifad-cms-visual-regression.ts` starts **two** isolated JSON-backed servers:

1. **Baseline** — current dependencies with `rollback-snapshots/pre-rifad-dynamic-cms-20261220/` overlaid on `src/`, `server/`, and `drizzle/` (pre-CMS UI).
2. **Current** — full RIPP-31 tree.

Both use synthetic `DATA_DIR` under `%TEMP%`; neither reads the live `data/` folder or binds to port 3002.

For each combination the script captures full-page PNGs, builds a red-channel diff, and reports `ratio = changedPixels / totalPixels`.

## Pixel matrix (35 comparisons)

| Variant ID | Viewport | Lang | Theme | Routes |
|---|---|---|---|---|
| `desktop-ar-light` | 1440×900 | AR | light | 12 public routes |
| `mobile-ar-light` | 390×844 | AR | light | 12 routes |
| `tablet-ar-light` | 820×1180 | AR | light | `/`, `/pricing`, `/contact` |
| `desktop-en-light` | 1440×900 | EN | light | `/`, `/pricing`, `/about` |
| `desktop-ar-dark` | 1440×900 | AR | dark | `/`, `/pricing`, `/contact` |
| `mobile-ar-dark` | 390×844 | AR | dark | `/`, `/about` |

Public routes in the full grid: `/`, `/pricing`, `/about`, `/contact`, `/help`, `/rules`, `/how`, `/services`, `/breeds`, `/listings`, `/breeders`, `/commission`.

**Outcome:** every `ratio` in `visual-regression-results.json` is **0** (reported as `0.000%` in the log).

Example triple (home, desktop AR light):

- Baseline: `evidence/visual/screenshots/baseline-home-desktop-ar-light.png`
- Current: `evidence/visual/screenshots/current-home-desktop-ar-light.png`
- Diff: `evidence/visual/screenshots/diff-home-desktop-ar-light.png` (visually empty)

## Responsive overflow

Widths exercised: 320, 360, 375, 414, 768, 820, 1024, 1280, 1440, 1920 (subset per lang/theme). No horizontal scrollbar overflow detected on any recorded row.

## Public accessibility (axe)

Eight public URLs scanned on baseline and current stacks. Stored violation lists are empty arrays → no new WCAG 2 A/AA issues attributed to CMS wiring at default published state.

## CMS admin UI evidence

Pixel parity applies to **public** pages only. Admin CMS screens are verified via:

- `evidence/acceptance/screenshots/admin-*.png` — every hub subpage (acceptance run 3).
- Scenario screenshots `S01`–`S20` in the same folder.

Automated axe on six admin subpages is documented in `08_TEST_RESULTS.md` (harness timeout on run 3; script order fix applied for reruns).

## PWA and caching

From `visual-regression-results.json` → `cacheAndPwa`:

- `/api/v1/cms/public` — `Cache-Control: no-cache`, ETag present, conditional **304** works.
- Service worker — API paths not cached; shell tag `rifad-pwa-shell-v2`.
- Preview `?cms_preview=1` — `noindex`, `no-cache`; normal home responses unchanged.
- Admin CMS API — `no-store`, **200** for synthetic super-admin session.