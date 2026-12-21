# AI processing privacy

- Tests enforce **mock** transport; no real Gemini spend in CI.
- Customer assistant: page context excludes other users' secrets (unit tests).
- Admin AI: separate store; admin-only routes.
- **Gemini free tier:** If enabled in prod, owner must accept Google terms + DPIA (`22` gap).
- Attachments: stored under controlled media paths; retention per media sweeper.