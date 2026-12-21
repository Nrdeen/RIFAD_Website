# Phase 06A — drizzle-kit devDependency + migrations

## OCI-safe separation

- **Runtime** `npm ci --omit=dev`: installs ORM + app deps only; **no drizzle-kit** (verified temp dir `mirbah-npm-ci-prod-06a`).
- **Migrate job** (CI/OCI): full `npm ci` or global `npx drizzle-kit` on build agent; run `tsx scripts/run-drizzle-migrate.ts --apply`.

## Scripts

| Script | Role |
| --- | --- |
| `scripts/run-drizzle-migrate.ts` | Applies SQL under `drizzle/` (0000–0007) |
| `scripts/run-phase03c-rehearsal.mjs` | Rehearses through 0006 → 0007 upgrade |

`run-phase03c-rehearsal.mjs` after 06A changes: **exit 0** (journal 0000–0007 intact).