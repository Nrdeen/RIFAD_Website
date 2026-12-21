import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AdminEnterpriseStore } from './enterpriseStore';
import { resolveAdminRoutePermission } from './adminRoutePermissions';
import { roleHasPermission, type StaffRole } from './rbac';

export async function resolveActiveStaffRole(
  store: AdminEnterpriseStore,
  userId: string
): Promise<StaffRole> {
  const row = await store.getStaff(userId);
  if (row && row.status === 'active') return row.staffRole;
  return 'read_only_analyst';
}

/** Enforces enterprise RBAC on all /api/v1/admin routes (except unauthenticated edge). */
export function createAdminRbacMiddleware(store: AdminEnterpriseStore): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth?.user || req.auth.user.role !== 'admin') {
      return next();
    }
    void (async () => {
      const raw = req.path || '/';
      const prefix = '/api/v1/admin';
      const subPath = raw.startsWith(prefix) ? raw.slice(prefix.length) || '/' : raw;
      const permission = resolveAdminRoutePermission(req.method, subPath);
      const role = await resolveActiveStaffRole(store, req.auth!.user.id);
      if (permission === null) {
        if (role !== 'super_admin') {
          return res.status(403).json({
            error: 'صلاحية غير معرّفة لهذا المسار',
            code: 'admin_route_unmapped',
          });
        }
        return next();
      }
      if (!roleHasPermission(role, permission)) {
        return res.status(403).json({
          error: 'صلاحيات المشرف غير كافية',
          code: 'admin_forbidden',
          required: permission,
        });
      }
      return next();
    })().catch(next);
  };
}