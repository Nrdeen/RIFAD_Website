# Browser verification — Phase 03C

Driver: `node scripts/run-phase03-verification.mjs` (dynamic loopback port, isolated `DATA_DIR` under `%TEMP%`).

Playwright: `scripts/playwright-phase03-auth.mjs` with `PHASE03C_SHOTS` → `phase-03c/screenshots/`.

## Workflows (not screenshots-only)

| ID | Flow | Result |
| --- | --- | --- |
| `api_register_201` | POST `/api/v1/auth/register` | PASS |
| `api_duplicate_register_202_no_session` | Duplicate phone → 202, no `sid` | PASS |
| `api_login_200` | POST login | PASS |
| `api_logout_200` | POST logout + CSRF | PASS |
| `register_password_hint_*` | 12-char hint EN/AR | PASS |
| `ui_login_flow` | UI login after API seed user | PASS |
| `auth_pages_mobile` | Register/login mobile | PASS |

Artifacts: `screenshots/playwright-phase03c-results.json`, PNGs `phase03c-*`.