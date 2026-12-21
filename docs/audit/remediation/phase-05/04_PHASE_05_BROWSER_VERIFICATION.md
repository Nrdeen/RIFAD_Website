# Phase 05 — Browser verification

Harness: `scripts/run-phase05-verification.mjs` (isolated JSON data dir, `AI_PROVIDER=mock`, `GEMINI_API_KEY` empty).

| Step | Result |
| --- | --- |
| Open home, click `ai-assistant-launcher` | **PASS** desktop + mobile |
| GET `/api/v1/ai/status` as guest | `guestAccess: allowed`, `mode: fallback` (dev harness) |
| Screenshots | `screenshots/desktop-guest-ai-open.png`, `screenshots/mobile-guest-ai-open.png` |

Production guest login UX: widget reads `guestAccess: login_required` and shows “سجّل الدخول للمحادثة” (code change in `AiAssistantWidget.tsx`). Full authenticated Playwright login flow not run in this harness (no demo accounts); covered by API tests for `ai_auth_required`.

**Real Gemini NOT TESTED** in browser.