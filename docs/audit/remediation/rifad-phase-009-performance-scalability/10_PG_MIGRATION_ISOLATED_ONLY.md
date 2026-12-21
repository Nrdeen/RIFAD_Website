# PG migration — isolated only

**File:** `drizzle/0013_rifad009_listings_status_published_idx.sql`

```sql
CREATE INDEX IF NOT EXISTS listings_status_published_at_idx
  ON listings (status, published_at DESC, id);
```

- **Not** applied to owner `data/` or production paths in this ticket.
- Apply on PG17 harness DB via `psql $DATABASE_URL -f drizzle/0013_rifad009_listings_status_published_idx.sql` when running PG-backed load tests.
- Additive only (`IF NOT EXISTS`); rollback = `DROP INDEX IF EXISTS listings_status_published_at_idx;`