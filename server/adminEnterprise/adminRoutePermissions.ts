import type { AdminPermission } from './rbac';

/** Deny-by-default: routes not listed require super_admin. */
const RULES: Array<{ methods: string[]; prefix: string; permission: AdminPermission }> = [
  { methods: ['GET'], prefix: '/overview', permission: 'monitoring:read' },
  { methods: ['GET'], prefix: '/users', permission: 'users:manage' },
  { methods: ['POST', 'PATCH', 'PUT', 'DELETE'], prefix: '/users', permission: 'users:manage' },
  { methods: ['GET'], prefix: '/sellers', permission: 'users:manage' },
  { methods: ['POST', 'PATCH'], prefix: '/sellers', permission: 'users:manage' },
  { methods: ['GET'], prefix: '/reports', permission: 'reports:read' },
  { methods: ['POST', 'PATCH'], prefix: '/reports', permission: 'reports:read' },
  { methods: ['GET'], prefix: '/audit-logs', permission: 'audit:read' },
  { methods: ['POST'], prefix: '/listings', permission: 'listings:moderate' },
  { methods: ['GET'], prefix: '/listings', permission: 'listings:moderate' },
  { methods: ['GET', 'POST', 'PATCH', 'DELETE'], prefix: '/ai', permission: 'ai:admin' },
  { methods: ['GET', 'POST', 'PATCH', 'DELETE'], prefix: '/monitoring', permission: 'monitoring:read' },
  { methods: ['GET', 'POST', 'PATCH', 'DELETE'], prefix: '/decision', permission: 'ai:admin' },
  { methods: ['GET', 'POST'], prefix: '/security', permission: 'sessions:read' },
  { methods: ['GET', 'POST', 'PATCH', 'DELETE'], prefix: '/enterprise', permission: 'staff:read' },
  { methods: ['POST', 'PATCH', 'DELETE'], prefix: '/enterprise/staff', permission: 'staff:manage' },
  { methods: ['GET', 'POST'], prefix: '/enterprise/mfa', permission: 'mfa:manage_self' },
  { methods: ['GET'], prefix: '/enterprise/audit', permission: 'audit:read' },
  { methods: ['GET', 'POST'], prefix: '/enterprise/sessions', permission: 'sessions:read' },
  { methods: ['POST'], prefix: '/enterprise/sessions', permission: 'sessions:revoke' },
  { methods: ['GET'], prefix: '/newsletter', permission: 'reports:read' },
  { methods: ['POST', 'PATCH', 'DELETE'], prefix: '/newsletter', permission: 'reports:read' },
  // Coarse gate only: every CMS handler re-checks its specific cms:* permission (edit, publish, legal, …).
  { methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], prefix: '/cms', permission: 'cms:view' },
  { methods: ['GET'], prefix: '/commissions', permission: 'finance:read' },
  { methods: ['PATCH'], prefix: '/commission-settings', permission: 'finance:manage' },
  { methods: ['GET'], prefix: '/commission-settings/versions', permission: 'finance:read' },
  { methods: ['POST'], prefix: '/commission-settings/preview', permission: 'finance:read' },
  { methods: ['GET', 'PATCH', 'POST'], prefix: '/subscription-plans', permission: 'finance:manage' },
];

export function resolveAdminRoutePermission(method: string, adminSubPath: string): AdminPermission | null {
  const path = adminSubPath.split('?')[0] || '/';
  for (const rule of RULES) {
    if (!rule.methods.includes(method.toUpperCase())) continue;
    if (path === rule.prefix || path.startsWith(`${rule.prefix}/`)) {
      return rule.permission;
    }
  }
  return null;
}

export function listAdminRoutePermissionMatrix(): typeof RULES {
  return [...RULES];
}