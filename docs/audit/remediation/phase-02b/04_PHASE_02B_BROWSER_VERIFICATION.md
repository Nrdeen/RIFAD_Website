# Phase 02B — Browser verification

Environment: isolated MIRBAH on loopback (`startIsolatedMirbah` + `SERVE_FRONTEND=true`), **not** the developer’s live `data/` tree.

## Playwright smoke

| Viewport | Pages | Status |
| --- | --- | --- |
| Desktop 1280×800 | `/`, `/login`, `/register` | PASS |
| Mobile 390×844 | `/`, `/login`, `/register` | PASS |

Screenshots:

- `screenshots/desktop-home.png`
- `screenshots/desktop-login.png`
- `screenshots/desktop-register.png`
- `screenshots/mobile-home.png`
- `screenshots/mobile-login.png`
- `screenshots/mobile-register.png`

Machine-readable: `screenshots/playwright-phase02b-results.json`.

## Manual follow-ups (not blocking 02B)

- Logged-in dashboard → Settings → change-password form (added in 02B; not in automated smoke path).
- Registration **202** ack: exercise duplicate phone in UI; expect message without dashboard redirect.

## Playwright install note

If `chromium.launch` fails with missing browser: run `npx playwright install chromium` from project root. This is an environment prerequisite, not a server availability issue.