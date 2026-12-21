# PostgreSQL concurrency

- Migration `0016` applied on isolated PG (`tests/integration/rifad-014a-pg-concurrency.test.ts`).
- **20 parallel** `upsertStaff` calls → `countByRole('read_only_analyst') >= 20`.
- Prior `rifad-013ba-pg-enterprise-store.test.ts` covers audit append + read.