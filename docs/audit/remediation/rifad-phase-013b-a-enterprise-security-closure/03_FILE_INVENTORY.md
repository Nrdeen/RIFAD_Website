# File inventory (013B-A)

- `server/adminEnterprise/pgEnterpriseStore.ts` — PG persistence
- `server/adminEnterprise/enterpriseStore.ts` — factory (fail-closed prod/pg)
- `server/adminEnterprise/adminRbacMiddleware.ts` — global admin enforcement
- `server/adminEnterprise/adminRoutePermissions.ts` — route matrix
- `server/db/schema.ts` — admin enterprise tables
- `drizzle/0016_admin_enterprise_security.sql`
- `server.ts` — wire store + RBAC
- `scripts/rifad-013ba-apply-enterprise-migration.mjs`
- `tests/integration/rifad-013ba-pg-enterprise-store.test.ts`
- `tests/helpers/isolatedMirbahHarness.ts` — synth super_admin seed