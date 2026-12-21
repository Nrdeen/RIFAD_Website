# 11 — Final visual / route matrix

**Artifact:** `artifacts/visual-matrix.json`  
**Runner:** `scripts/run-rifad-final-design-matrix-only.mjs` + `scripts/rifad-final-design-auth-matrix-patch.mjs`  
**Server:** isolated loopback JSON + synthetic seed (never owner `:3002`)

## Coverage

| Dimension | Values |
|-----------|--------|
| Viewports (px) | 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920 |
| Locale / direction | `ar` RTL, `en` LTR |
| Theme | `light`, `dark` (`souq-theme` + `dark` class) |
| Role | `guest` (22 public routes), `user` (dashboard/profile/messages @ 390+1280), `admin` (`/admin`, `/admin/overview` @ 390+1280) |

Public routes: `/`, `/listings`, `/login`, `/register`, `/services`, `/breeds`, `/breeders`, `/pricing`, `/commission`, `/weights`, `/gestation-calculator`, `/feast`, `/transport-calculator`, `/feed-calculator`, `/occasions`, `/how`, `/help`, `/about`, `/rules`, `/privacy`, `/terms`, `/contact`.

## Results (2026-12-20 Europe/Istanbul)

| Metric | Count |
|--------|------:|
| **Total probes** | 1008 |
| **Pass** | 1008 |
| **Warn** (mobile horizontal overflow) | 0 |
| **Fail** | 0 |
| **Skip** | 0 |

Auth probes initially skipped (`login_failed`) because Playwright `APIRequestContext` sent `sec-fetch-site: cross-site`. **Fixed** via Node `http` login + `context.addCookies()` (synthetic admin `0593100100` / seller `0598880204`).

Sample PNGs: `artifacts/matrix-png/sample-{ar|en}-{light|dark}-390.png`.

## Notes

- Listing detail, add/edit, and per-id admin sections are not in the automated path matrix (require dynamic IDs); covered indirectly via integration tests and spot screenshots.
- Matrix uses **production** server + real routes, not Tasmem4 mock.