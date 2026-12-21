# 03 — TASK 2 Administrators, roles & permissions

**Verdict:** CONDITIONAL_PASS (UI + existing APIs; invite = provision + mustChangePassword; MFA step-up via existing enterprise MFA routes)

## UI

- Route: `/admin/admin-access`
- Component: `src/components/admin/enterprise/AdminEnterpriseHub.tsx`
- Tabs: overview, admins, roles, permissions, invites, sessions, activity, security history
- API client: `src/lib/admin-enterprise-api.ts` (no `api.ts` SHA change)
- New endpoint: `GET /api/v1/admin/enterprise/me`

## Backend

Extends RIFAD-013B `server/adminEnterprise/*` — no duplicate auth layer.

## §11 Owner CMS

`data/admin-enterprise-security.json` contains `usr_4ddd425b` as `super_admin` + `ownerProtected` (bootstrap audit `asec_owner_cms_bootstrap`). **No username hardcode** in routes. Verified via `scripts/verify-owner-cms-bootstrap.mjs` when preview data present.

**Test:** `tests/integration/rifad-final-admin-enterprise-me.test.ts`