# PG admin conversations

- Migration: `drizzle/0008_admin_ai_conversation_records.sql`
- Schema: `adminAiConversationRecords` in `server/db/schema.ts`
- Store: `AdminAiConversationStore` — `persistence: 'postgres' | 'json'`
- Wiring: `server.ts` passes `conversationPersistence: splitStores.splitBackend` + `db: pgDb`
- Fail-closed: `AdminAiConversationPersistenceError` → HTTP 503 (no JSON fallback when postgres mode)
- Rehearsal: disposable PG17 harness only (ticket constraint)