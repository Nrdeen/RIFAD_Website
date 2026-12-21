import type express from 'express';
import type { AppConfig } from '../config';
import type { MarketplaceRepository } from '../repositories/types';
import {
  isSessionIncidentExecuteTarget,
  previewUserSessionIncident,
  sessionRef,
  userRef,
} from './sessionIncident';

export interface AdminSecurityRouteDeps {
  config: AppConfig;
  repo: MarketplaceRepository & {
    listSessionsForUser(userId: string): Promise<import('../auth/sessions').SessionRecord[]>;
    getSessionOperatorSummary(): Promise<{ activeSessions: number; distinctUsers: number }>;
  };
}

export function registerAdminSecurityRoutes(
  app: express.Express,
  deps: AdminSecurityRouteDeps,
  asyncHandler: (
    fn: (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => Promise<unknown>
  ) => express.RequestHandler
): void {
  if (!deps.config.sessionIncidentToolsEnabled) return;

  app.get(
    '/api/v1/admin/security/session-summary',
    asyncHandler(async (_req, res) => {
      const summary = await deps.repo.getSessionOperatorSummary();
      res.json({ ...summary, dryRunCapable: true });
    })
  );

  app.post(
    '/api/v1/admin/security/session-incident',
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
      if (!userId) {
        return res.status(400).json({ error: 'معرف المستخدم مطلوب', code: 'missing_user' });
      }

      const user = await deps.repo.findUserById(userId);
      if (!user) {
        return res.status(404).json({ error: 'المستخدم غير موجود', code: 'not_found' });
      }

      const sessions = await deps.repo.listSessionsForUser(userId);
      const preview = previewUserSessionIncident(user, sessions, {
        idleMs: deps.config.sessionIdleMs,
        allowedExecuteUserIds: deps.config.sessionIncidentExecuteUserIds,
        executeEnabled: deps.config.sessionIncidentExecuteEnabled,
      });

      const dryRun = body.dryRun !== false;
      if (dryRun) {
        return res.json(preview);
      }

      if (deps.config.isProd) {
        return res.status(403).json({
          error: 'إلغاء الجلسات الجماعي عبر HTTP معطّل في بيئة الإنتاج.',
          code: 'prod_bulk_http_disabled',
          targetUserRef: userRef(userId),
        });
      }

      if (!deps.config.sessionIncidentExecuteEnabled) {
        return res.status(403).json({
          error:
            'تنفيذ إلغاء الجلسات معطّل. فعّل SESSION_INCIDENT_ISOLATED وSESSION_INCIDENT_EXECUTE في بيئة معزولة فقط.',
          code: 'execute_disabled',
          targetUserRef: userRef(userId),
        });
      }

      if (!deps.config.sessionIncidentIsolated) {
        return res.status(403).json({
          error: 'تنفيذ إلغاء الجلسات يتطلب بيئة معزولة (SESSION_INCIDENT_ISOLATED).',
          code: 'not_isolated',
          targetUserRef: userRef(userId),
        });
      }

      if (!isSessionIncidentExecuteTarget(user, deps.config.sessionIncidentExecuteUserIds)) {
        return res.status(403).json({
          error:
            'المستخدم غير مدرج في قائمة SESSION_INCIDENT_EXECUTE_USER_IDS. البادئات الاصطناعية لا تمنح أي امتياز.',
          code: 'execute_not_allowlisted',
          targetUserRef: userRef(userId),
        });
      }

      const exceptSessionId =
        typeof body.exceptSessionId === 'string' ? body.exceptSessionId.trim() : undefined;
      const revokedIds = await deps.repo.revokeAllSessionsForUser(userId, exceptSessionId);
      return res.json({
        dryRun: false,
        targetUserRef: userRef(userId),
        revokedCount: revokedIds.length,
        revokedSessionRefs: revokedIds.map(sessionRef),
        executeAllowlisted: true,
      });
    })
  );
}