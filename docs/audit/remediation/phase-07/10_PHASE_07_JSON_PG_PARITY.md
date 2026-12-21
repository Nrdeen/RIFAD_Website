# Phase 07 — JSON vs PG parity (report §21 / file 10)

Machine-readable: `10_PHASE_07_JSON_PG_PARITY.json`.

Both isolated backends return HTTP 200 on `health`, `listings`, and `bootstrap`. Seller/listing counts differ by seed (JSON harness includes synthetic npromo seller). No data mutation on live stores.