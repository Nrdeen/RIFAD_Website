# Conversation persistence audit (JSON + PG)

## Public assistant (`AiConversationStore`)

- JSON file `ai-conversations.json` and optional Postgres table `ai_conversation_records` (existing migration).
- Owner key: authenticated user / guest scope.

## Admin command center (006C-A)

- **New** `AdminAiConversationStore` → `admin-ai-conversations.json` under `DATA_DIR`.
- Owner key: `admin-ai:{adminUserId}` — list/get/delete enforce owner match (isolation tested).
- Chat persists turns after each mock/gemini reply; UI supports list / reopen / delete / new thread.

## Postgres for admin conversations?

| Option | Finding |
|--------|---------|
| Reuse `ai_conversation_records` | Possible but mixes scopes; requires schema discriminator + migration |
| Dedicated admin table | New migration + dual-write |

**Decision (006C-A):** **No migration applied.** JSON persistence only, matching lowest-risk 006C pattern.

## Approval gate before migration

1. Product sign-off on retention (40 threads / 80 messages caps).
2. Proposed migration draft: `admin_ai_conversation_records` JSONB + `owner_key` index.
3. Disposable PG17 rehearsal + rollback script.

**Status:** documented here — **STOP for approval** before any Drizzle migration lands.