# Rollback manifest

Restore `rollback-pre-edit/` admin server + UI; remove `0008` migration entry if reverting DB (disposable PG rehearsal only). Revert `server.ts` admin `db` + `conversationPersistence` wiring to 006C-A state for JSON-only conversations.