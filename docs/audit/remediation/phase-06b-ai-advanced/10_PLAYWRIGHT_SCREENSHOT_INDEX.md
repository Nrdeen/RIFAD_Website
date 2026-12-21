# Playwright evidence (mock AI)

**Script:** `scripts/run-phase06b-playwright.mjs`  
**Provider:** `AI_PROVIDER=mock`  
**Raw:** `artifacts/playwright-phase06b-results.json`

| File | Locale | Viewport | Scene |
|------|--------|----------|-------|
| `screenshots/ar_1280_ai_open.png` | ar-SA | 1280×800 desktop | AI dialog open (guest) |
| `screenshots/en_390_ai_open.png` | en-US | 390×844 mobile | AI dialog open (guest, locale via localStorage) |

Server: isolated JSON store, `RATE_LIMIT_BACKEND=json`, synthetic seed via `isolatedMirbahHarness`.