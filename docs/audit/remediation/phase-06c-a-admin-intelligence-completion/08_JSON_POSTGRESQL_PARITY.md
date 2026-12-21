# JSON / PostgreSQL parity (006C-A scope)

Admin AI tools consume `MarketplaceRepository` only — same contract for JSON and Postgres backends.

- **Overview / audit / commissions:** exercised via integration tests + fake repo; PG path inherits existing `getAdminOverview` / `getAdminCommissions` implementations (no new SQL).
- **Admin conversations:** JSON file only in 006C-A (no PG table).

Regression: full `npm test` with `MIRBAH_PG_ISOLATED_ENV` (**121 pass**).

Extended workflow parity for commissions beyond admin snapshot remains in phase-07 suites (unchanged).