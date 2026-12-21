# Phase 03B — Browser verification

Driver: `scripts/run-phase03-verification.mjs` (dynamic loopback port, `DATA_DIR` under `%TEMP%`).

Playwright: `scripts/playwright-phase03-auth.mjs` — desktop + mobile register/login captures.

| Check | Status |
| --- | --- |
| Password hint EN/AR on register | **PASS** |
| Mobile auth pages load | **PASS** |

Artifacts: `screenshots/phase03b-*.{png}` and `playwright-phase03b-results.json`.