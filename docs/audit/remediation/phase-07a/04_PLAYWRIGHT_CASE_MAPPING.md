# Phase 07A — Playwright case mapping (167 assertions)

**Runner:** `scripts/run-phase07a-playwright.mjs` → `playwright-phase07a-matrix.mjs`

| Bucket | Count | IDs |
|--------|------:|-----|
| Public routes × 5 VP × 2 locales × 15 paths | 150 | `public_{vp}_{locale}_{path}` |
| Chromium-only full paths | 150 | all 15 paths per locale |
| Firefox/WebKit partial | 8+8 | first 4 paths only (if browsers installed) |
| Browser launch | 2 | `browser_firefox_launch`, `browser_webkit_launch` (SKIP if missing) |
| API auth/listing/financial/AI/security | 16 | `auth_*`, `seller_*`, `admin_*`, `buyer_*`, `financial_*`, `ai_*`, `security_*` |
| WS handshake | 1 | `messaging_ws_buyer_handshake` |
| WS two-context delivery | 1 | `messaging_ws_two_context_delivery` |

**Breeder failures (phase-07):** 10 cases `public_*__breeders` — **all PASS** in phase-07a with direct `/breeders` navigation and strict DOM checks.

**Artifact:** `screenshots/playwright-phase07a-results.json` — `failed: 0`.