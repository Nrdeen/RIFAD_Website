# UX-002 — AI launcher vs mobile chrome

## Reproduction matrix (synthetic harness)

Viewports **360 / 390 / 430** × locales **ar / en** × assistant **open / closed** on home.

| Evidence | Path |
|----------|------|
| Before (pre-fix reference) | `screenshots/ux-002-before/viewport/` (copied from phase-08a home shots) |
| After | `screenshots/ux-002-after/viewport/` |

## Fix (layout-only)

- `AiAssistantWidget.tsx`: increased `bottom` calc above `MobileBottomNav` (`5.75rem` + safe-area).
- `App.tsx`: main shell `pb` **5.25rem** on `md:hidden` routes with bottom nav.
- No AI auth/quota/policy changes.

**Observation:** Launcher and dialog clear bottom nav tap targets on 390px after adjustment; footer CTAs gain scroll padding via shell `pb`.