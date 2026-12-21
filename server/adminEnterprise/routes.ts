import type express from 'express';
import type { AppConfig } from '../config';
import type { MarketplaceRepository } from '../repositories/types';
import {
  isStaffRole,
  permissionsForRole,
  roleHasPermission,
  STAFF_ROLES,
  type AdminPermission,
  type StaffRole,
} from './rbac';
import type { AdminEnterpriseStore, StaffAssignment } from './enterpriseStore';
import {
  buildOtpAuthUrl,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  sealTotpSecret,
  unsealTotpSecret,
  verifyRecoveryCode,
  verifyTotp,
} from './mfa';

export interface AdminEnterpriseRouteDeps {
  config: AppConfig;
  store: AdminEnterpriseStore;
  repo: MarketplaceRepository & {
    listSessionsForUser(userId: string): Promise<import('../auth/sessions').SessionRecord[]>;
    revokeSession(sessionId: string): Promise<void>;
    revokeAllSessionsForUser(userId: string, exceptSessionId?: string): Promise<string[]>;
  };
}

async function resolveStaffRole(store: AdminEnterpriseStore, userId: string): Promise<StaffRole> {
  const row = await store.getStaff(userId);
  if (row && row.status === 'active') return row.staffRole;
  return 'read_only_analyst';
}

function requireEnterprisePermission(permission: AdminPermission) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ code: 'unauthenticated', error: 'يجب تسجيل الدخول' });
    }
    const store = (req as express.Request & { enterpriseStore?: AdminEnterpriseStore }).enterpriseStore;
    if (!store) return res.status(500).json({ code: 'misconfigured', error: 'enterprise store missing' });
    const role = await resolveStaffRole(store, req.auth.user.id);
    if (!roleHasPermission(role, permission)) {
      return res.status(403).json({ code: 'forbidden', error: 'صلاحية إدارية غير كافية' });
    }
    return next();
  };
}

export function registerAdminEnterpriseRoutes(
  app: express.Express,
  deps: AdminEnterpriseRouteDeps,
  asyncHandler: (
    fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>
  ) => express.RequestHandler
): void {
  const store = deps.store;
  const attachStore: express.RequestHandler = (req, _res, next) => {
    (req as express.Request & { enterpriseStore?: typeof store }).enterpriseStore = store;
    next();
  };

  app.use('/api/v1/admin/enterprise', attachStore);

  app.get(
    '/api/v1/admin/enterprise/me',
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const staffRole = await resolveStaffRole(store, req.auth.user.id);
      const grants = permissionsForRole(staffRole);
      const permissions = grants.length === 1 && grants[0] === '*' ? ['*'] : [...grants];
      res.json({
        userId: req.auth.user.id,
        staffRole,
        permissions,
      });
    })
  );

  app.get(
    '/api/v1/admin/enterprise/roles',
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const actorRole = await resolveStaffRole(store, req.auth.user.id);
      if (!roleHasPermission(actorRole, 'roles:read')) {
        return res.status(403).json({ code: 'forbidden' });
      }
      res.json({
        roles: STAFF_ROLES.map((id) => ({ id, permissions: permissionsForRole(id) })),
      });
    })
  );

  app.get(
    '/api/v1/admin/enterprise/staff',
    requireEnterprisePermission('staff:read'),
    asyncHandler(async (_req, res) => {
      res.json({ staff: await store.listStaff() });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/staff',
    requireEnterprisePermission('staff:manage'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const body = req.body || {};
      const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
      const staffRole = typeof body.staffRole === 'string' ? body.staffRole.trim() : '';
      if (!userId || !isStaffRole(staffRole)) {
        return res.status(400).json({ code: 'invalid_body' });
      }
      const user = await deps.repo.findUserById(userId);
      if (!user || user.role !== 'admin') {
        return res.status(400).json({ code: 'not_admin_user' });
      }
      const ownerProtected = body.ownerProtected === true;
      const row: StaffAssignment = {
        userId,
        staffRole,
        status: 'active',
        ownerProtected,
        mustChangePassword: body.mustChangePassword === true,
        mfaEnabled: false,
        invitedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await store.upsertStaff(row);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'staff.provisioned',
        payload: { userId, staffRole, ownerProtected },
      });
      res.status(201).json({ staff: row });
    })
  );

  app.patch(
    '/api/v1/admin/enterprise/staff/:userId',
    requireEnterprisePermission('staff:manage'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const targetId = req.params.userId;
      const existing = await store.getStaff(targetId);
      if (!existing) return res.status(404).json({ code: 'not_found' });
      if (existing.ownerProtected && req.body?.staffRole && req.body.staffRole !== existing.staffRole) {
        return res.status(403).json({ code: 'owner_protected' });
      }
      if (existing.staffRole === 'super_admin' && req.body?.staffRole && req.body.staffRole !== 'super_admin') {
        const supers = await store.countByRole('super_admin');
        if (supers <= 1) {
          return res.status(403).json({ code: 'last_super_admin' });
        }
      }
      const next: StaffAssignment = {
        ...existing,
        staffRole: isStaffRole(req.body?.staffRole) ? req.body.staffRole : existing.staffRole,
        status: req.body?.status === 'suspended' ? 'suspended' : req.body?.status === 'active' ? 'active' : existing.status,
        updatedAt: new Date().toISOString(),
      };
      await store.upsertStaff(next);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'staff.updated',
        payload: { userId: targetId, status: next.status, staffRole: next.staffRole },
      });
      res.json({ staff: next });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/mfa/setup',
    requireEnterprisePermission('mfa:manage_self'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const staff = await store.getStaff(req.auth.user.id);
      if (staff?.ownerProtected && deps.config.isProd) {
        return res.status(403).json({ code: 'owner_mfa_disabled_remote' });
      }
      const secret = generateTotpSecret();
      const secretHash = sealTotpSecret(secret, deps.config.csrfSecret);
      await store.saveMfa({ userId: req.auth.user.id, secretHash });
      const label = req.auth.user.username || req.auth.user.phone || req.auth.user.id;
      res.json({
        otpauthUrl: buildOtpAuthUrl(label, secret),
        secretPreview: `${secret.slice(0, 4)}…`,
        message: 'Mock/local — scan QR in dev only; secret shown once in response for synthetic tests',
        secretForSyntheticTestOnly: secret,
      });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/mfa/verify',
    requireEnterprisePermission('mfa:manage_self'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const token = typeof req.body?.token === 'string' ? req.body.token : '';
      const mfa = await store.getMfa(req.auth.user.id);
      if (!mfa) return res.status(400).json({ code: 'mfa_not_started' });
      let secretPlain = '';
      try {
        secretPlain = unsealTotpSecret(mfa.secretHash, deps.config.csrfSecret);
      } catch {
        return res.status(400).json({ code: 'mfa_corrupt' });
      }
      const check = await verifyTotp(secretPlain, token, mfa.lastTotpStep);
      if (!check.ok) return res.status(400).json({ code: 'invalid_totp' });
      await store.saveMfa({
        ...mfa,
        enabledAt: new Date().toISOString(),
        lastTotpStep: check.step,
      });
      const codes = generateRecoveryCodes();
      const records = await Promise.all(
        codes.map(async (code) => ({
          id: `arc_${code.slice(0, 6)}`,
          userId: req.auth!.user.id,
          codeHash: await hashRecoveryCode(code),
        }))
      );
      await store.replaceRecoveryCodes(req.auth.user.id, records);
      const assignment = await store.getStaff(req.auth.user.id);
      if (assignment) {
        await store.upsertStaff({ ...assignment, mfaEnabled: true, updatedAt: new Date().toISOString() });
      }
      await deps.repo.revokeAllSessionsForUser(req.auth.user.id, req.auth.session.id);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'mfa.enabled',
        payload: { userId: req.auth.user.id },
      });
      res.json({ ok: true, recoveryCodes: codes });
    })
  );

  app.get(
    '/api/v1/admin/enterprise/audit',
    requireEnterprisePermission('audit:read'),
    asyncHandler(async (_req, res) => {
      res.json({ events: await store.listAudit(200) });
    })
  );

  app.get(
    '/api/v1/admin/enterprise/sessions/:userId',
    requireEnterprisePermission('sessions:read'),
    asyncHandler(async (req, res) => {
      const sessions = await deps.repo.listSessionsForUser(req.params.userId);
      res.json({
        sessions: sessions.map((s) => ({
          id: s.id.slice(0, 8) + '…',
          lastSeenAt: s.lastSeenAt,
          expiresAt: s.expiresAt,
        })),
      });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/sessions/:userId/revoke-all',
    requireEnterprisePermission('sessions:revoke'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const revoked = await deps.repo.revokeAllSessionsForUser(req.params.userId);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'sessions.revoked_all',
        payload: { userId: req.params.userId, count: revoked.length },
      });
      res.json({ revokedCount: revoked.length });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/staff/:userId/reset-password',
    requireEnterprisePermission('staff:manage'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const targetId = req.params.userId;
      const existing = await store.getStaff(targetId);
      if (!existing) return res.status(404).json({ code: 'not_found' });
      if (existing.ownerProtected && deps.config.isProd) {
        return res.status(403).json({ code: 'owner_protected' });
      }
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (newPassword.length < 12) {
        return res.status(400).json({ code: 'weak_password', error: '12+ chars required for admin reset' });
      }
      const { hashPassword } = await import('../auth/password');
      await deps.repo.updateCredential(targetId, await hashPassword(newPassword));
      await store.upsertStaff({
        ...existing,
        mustChangePassword: true,
        updatedAt: new Date().toISOString(),
      });
      await deps.repo.revokeAllSessionsForUser(targetId);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'staff.password_reset',
        payload: { userId: targetId },
      });
      res.json({ ok: true, mustChangePassword: true });
    })
  );

  app.post(
    '/api/v1/admin/enterprise/ownership/transfer',
    requireEnterprisePermission('staff:manage'),
    asyncHandler(async (req, res) => {
      if (!req.auth) return res.status(401).json({ code: 'unauthenticated' });
      const actorRole = await resolveStaffRole(store, req.auth.user.id);
      if (actorRole !== 'super_admin') {
        return res.status(403).json({ code: 'forbidden' });
      }
      const actorStaff = await store.getStaff(req.auth.user.id);
      const actorUser = await deps.repo.findUserById(req.auth.user.id);
      if (
        actorStaff?.ownerProtected &&
        actorUser?.username === 'khaled.admin'
      ) {
        return res.status(403).json({ code: 'owner_transfer_blocked', error: 'khaled.admin cannot transfer ownership via API' });
      }
      const token = typeof req.body?.totpToken === 'string' ? req.body.totpToken : '';
      const mfa = await store.getMfa(req.auth.user.id);
      if (mfa?.enabledAt) {
        let secretPlain = '';
        try {
          secretPlain = unsealTotpSecret(mfa.secretHash, deps.config.csrfSecret);
        } catch {
          return res.status(400).json({ code: 'mfa_corrupt' });
        }
        const check = await verifyTotp(secretPlain, token, mfa.lastTotpStep);
        if (!check.ok) return res.status(403).json({ code: 'step_up_required' });
        await store.saveMfa({ ...mfa, lastTotpStep: check.step });
      }
      const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
      if (!targetUserId || targetUserId === req.auth.user.id) {
        return res.status(400).json({ code: 'invalid_target' });
      }
      const targetUser = await deps.repo.findUserById(targetUserId);
      if (!targetUser || targetUser.role !== 'admin') {
        return res.status(400).json({ code: 'not_admin_user' });
      }
      const targetStaff =
        (await store.getStaff(targetUserId)) ||
        ({
          userId: targetUserId,
          staffRole: 'general_admin',
          status: 'active',
          ownerProtected: false,
          mustChangePassword: false,
          mfaEnabled: false,
          updatedAt: new Date().toISOString(),
        } as StaffAssignment);
      if (!actorStaff) {
        return res.status(400).json({ code: 'actor_not_staff' });
      }
      const demoted: StaffAssignment = {
        ...actorStaff,
        staffRole: 'general_admin',
        ownerProtected: false,
        updatedAt: new Date().toISOString(),
      };
      const promoted: StaffAssignment = {
        ...targetStaff,
        staffRole: 'super_admin',
        ownerProtected: true,
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
      await store.upsertStaff(demoted);
      await store.upsertStaff(promoted);
      await store.appendAudit({
        actorUserId: req.auth.user.id,
        eventType: 'ownership.transferred',
        payload: { fromUserId: req.auth.user.id, toUserId: targetUserId },
      });
      res.json({ ok: true, fromUserId: req.auth.user.id, toUserId: targetUserId });
    })
  );
}