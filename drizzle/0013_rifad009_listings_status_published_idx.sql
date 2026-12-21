-- RIFAD-009: additive index for published listing feeds (isolated PG apply only in phase audit)
CREATE INDEX IF NOT EXISTS "listings_status_published_at_idx"
  ON "listings" ("status", "published_at" DESC, "id");