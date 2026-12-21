# RBAC endpoint matrix

Source: `server/adminEnterprise/adminRoutePermissions.ts` + `rbac.ts`.

**Default:** unmapped `/api/v1/admin/*` routes require `super_admin`.

| Prefix (under `/api/v1/admin`) | Methods | Permission |
|----------------------------------|---------|------------|
| `/overview` | GET | `monitoring:read` |
| `/users` | * | `users:manage` |
| `/sellers` | GET, POST, PATCH | `users:manage` |
| `/reports` | GET, POST, PATCH | `reports:read` |
| `/audit-logs` | GET | `audit:read` |
| `/listings` | GET, POST | `listings:moderate` |
| `/ai` | * | `ai:admin` |
| `/monitoring` | * | `monitoring:read` |
| `/decision` | * | `ai:admin` |
| `/security` | GET, POST | `sessions:read` |
| `/enterprise` | * | `staff:read` (+ finer checks per-route) |

Middleware: `createAdminRbacMiddleware` on all admin routes after `requireAdmin`.