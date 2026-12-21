# Admin UI completion

`AdminAiCommandCenterSection`:

- Period selector (`admin-ai-period-*`)
- KPI row + listings bar chart (real snapshot metrics — no fabricated totals)
- Brief v2 panel (13 sections)
- Conversation history sidebar (reopen / delete / new)
- Chat with `conversationId` + `period` on send

No PDF / Excel / schedule buttons (006D boundary).

API: `GET /analytics`, conversation CRUD, `POST /brief|/chat` with `period` — see `adminRoutes.ts`.