# Security & adapter

- All routes under `/api/v1/admin/ai` behind existing `requireAdmin`.
- `validateAiInput` on chat; empty/oversized messages rejected.
- Conversation isolation per `admin-ai:{userId}`.
- `AdminGeminiAdapter` — mocked two-round tool loop in `phase06c-admin-ai.test.ts` (no live Gemini).