/** RIFAD-013B — deny-by-default admin RBAC catalog. */

export const STAFF_ROLES = [
  'super_admin',
  'general_admin',
  'listing_moderator',
  'user_management',
  'breeder_verification',
  'finance',
  'support',
  'security_audit',
  'content_catalog',
  'read_only_analyst',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type AdminPermission =
  | 'staff:read'
  | 'staff:manage'
  | 'roles:read'
  | 'sessions:read'
  | 'sessions:revoke'
  | 'mfa:manage_self'
  | 'mfa:manage_others'
  | 'audit:read'
  | 'listings:moderate'
  | 'users:manage'
  | 'finance:read'
  | 'finance:manage'
  | 'reports:read'
  | 'ai:admin'
  | 'monitoring:read'
  | 'privacy:admin'
  | CmsPermission;

/** RIPP-31 Dynamic CMS: granular content-management permissions. */
export const CMS_PERMISSIONS = [
  'cms:view',
  'cms:edit',
  'cms:media',
  'cms:publish',
  'cms:schedule',
  'cms:branding',
  'cms:navigation',
  'cms:legal',
  'cms:restore',
  'cms:archive',
] as const;

export type CmsPermission = (typeof CMS_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<StaffRole, AdminPermission[] | ['*']> = {
  super_admin: ['*'],
  general_admin: [
    'staff:read',
    'roles:read',
    'sessions:read',
    'audit:read',
    'listings:moderate',
    'users:manage',
    'finance:read',
    'reports:read',
    'ai:admin',
    'monitoring:read',
    'privacy:admin',
    'mfa:manage_self',
    'cms:view',
    'cms:edit',
    'cms:media',
    'cms:publish',
    'cms:schedule',
    'cms:branding',
    'cms:navigation',
    'cms:restore',
    'cms:archive',
  ],
  listing_moderator: ['listings:moderate', 'audit:read', 'mfa:manage_self'],
  user_management: ['users:manage', 'sessions:read', 'sessions:revoke', 'audit:read', 'mfa:manage_self'],
  breeder_verification: ['users:manage', 'audit:read', 'mfa:manage_self'],
  finance: ['finance:read', 'finance:manage', 'audit:read', 'mfa:manage_self'],
  support: ['users:manage', 'sessions:read', 'audit:read', 'mfa:manage_self'],
  security_audit: ['staff:read', 'roles:read', 'sessions:read', 'audit:read', 'mfa:manage_self'],
  content_catalog: ['reports:read', 'audit:read', 'mfa:manage_self', 'cms:view', 'cms:edit', 'cms:media'],
  read_only_analyst: [
    'staff:read',
    'roles:read',
    'audit:read',
    'reports:read',
    'monitoring:read',
    'mfa:manage_self',
    'cms:view',
  ],
};

export function permissionsGrantedTo(role: StaffRole, candidates: readonly AdminPermission[]): AdminPermission[] {
  return candidates.filter((p) => roleHasPermission(role, p));
}

export function permissionsForRole(role: StaffRole): AdminPermission[] | ['*'] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function roleHasPermission(role: StaffRole, permission: AdminPermission): boolean {
  const grants = permissionsForRole(role);
  if (grants.length === 1 && grants[0] === '*') return true;
  return (grants as AdminPermission[]).includes(permission);
}

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}