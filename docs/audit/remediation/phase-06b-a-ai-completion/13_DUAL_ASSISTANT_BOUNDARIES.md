# Dual-assistant boundaries (documentation only)

## In scope (006B-A)

- Single production assistant path: mock or Gemini provider behind `AiAssistantService`.
- Read-only tools catalog unchanged in mutability; `getAccountSummary` scoped to session user.

## Explicitly out of scope

- Admin AI routes, admin function declarations, or elevated data export.
- Phase **006C** UX/redesign — **NOT STARTED**.
- Live Gemini API calls — **NOT TESTED**.

## Security inheritance

Phase 05/05A guardrails, rate limits, and global provider budget apply to the public assistant only.