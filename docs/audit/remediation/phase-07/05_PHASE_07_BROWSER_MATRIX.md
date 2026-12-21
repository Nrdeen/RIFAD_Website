# Phase 07 — Browser matrix (§19–20)

**Launcher:** `scripts/run-phase07-playwright.mjs` (dynamic loopback port, isolated `DATA_DIR`, `AI_PROVIDER=mock`, `SERVE_FRONTEND=true`).

**Viewports:** 1920×1080, 1366×768, 768×1024, 390×844, 360×800.

**Locales:** `ar-SA`, `en-US` (+ `mirbah_locale=en` init script).

**Engines:** Chromium (full matrix); Firefox/WebKit SKIP if binaries missing.

**Artifacts:** `screenshots/playwright-phase07-results.json`, `screenshots/png/home-desktop-ar.png`.

**Assertions:** HTTP ok, `#root` text length, nav landmark, API flows — not screenshot-only.