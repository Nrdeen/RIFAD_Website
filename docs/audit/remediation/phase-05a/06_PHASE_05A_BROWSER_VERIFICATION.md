# Phase 05A — Browser verification

Script: `scripts/run-phase05a-playwright.mjs`  
Sub-script: `scripts/playwright-phase05a-ai.mjs`

| Scenario | Policy | Locales | Viewports |
| --- | --- | --- | --- |
| `dev_guest` | `AI_ALLOW_GUEST=true` | ar, en | desktop 1280×900, Pixel 5 |
| `prod_guest` | `AI_ALLOW_GUEST=false` (prod policy without full prod boot) | ar, en | same |

Artifacts: `screenshots/desktop-*-open.png`, `mobile-*-open.png`, JSON per run.

**Mobile blank space:** drawer uses overlay launcher capture (`fullPage: false`). Residual bottom gap in mobile PNGs is **viewport/artifact** (fixed launcher + partial drawer clip), not a functional blocking bug; no layout code change required for 05A.

**Not exercised in Playwright (covered by unit/API tests):** authenticated chat stream, account switch, quota exhaustion UI, `AI_ASSISTANT_ENABLED=false` — documented gap for 06 if needed.

**Real Gemini NOT TESTED.**