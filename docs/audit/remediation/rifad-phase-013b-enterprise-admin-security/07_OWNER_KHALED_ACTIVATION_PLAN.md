# Owner activation plan — khaled.admin (DO NOT EXECUTE)

1. Owner approves staff role assignment (`super_admin` or scoped role) in staging only.
2. Apply `drizzle/0016_admin_enterprise_security.sql` on production Postgres during maintenance window.
3. Wire `PgAdminEnterpriseStore` (future) or import JSON assignments via controlled script.
4. MFA: owner opts in separately; keep `ownerProtected: true` on production owner row.
5. Verify audit stream and session revoke in staging before any production MFA requirement.

**This agent run did not modify khaled.admin credentials, role, or MFA.**