# Security — fail-closed PG

When `STORAGE_BACKEND=postgres`, admin chat/conversation create uses Postgres only. Missing DB or write failure surfaces `503` (`admin_ai_pg_*` codes). Cross-admin isolation unchanged. Tests: `phase06cb-admin-closure.test.ts`.