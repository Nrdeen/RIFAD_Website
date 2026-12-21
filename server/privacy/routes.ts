import type express from 'express';
import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/client';
import type { MarketplaceRepository } from '../repositories/types';
import { AiConversationStore } from '../ai/conversationsStore';
import { isAccountDeletionWorkerEnabled } from './flags';
import { collectPrivacyExportForUser } from './exportCollector';
import { PrivacyDeletionRequestStore } from './deletionRequestStore';
import { isPrivacyLegalHoldActive } from './legalHold';
import { runSyntheticAccountDeletion } from './deletionEngine';
import type { DeletionRequestStatus } from './deletionTypes';

function asyncHandler(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function authUser(req: express.Request): { id: string } | null {
  const auth = (req as express.Request & { auth?: { user?: { id: string } } }).auth;
  return auth?.user?.id ? auth.user : null;
}

export function createPrivacyDeletionRequestStore(
  config: AppConfig,
  db?: AppDatabase
): PrivacyDeletionRequestStore {
  const persistence = config.storageBackend === 'postgres' && db ? 'postgres' : 'json';
  return new PrivacyDeletionRequestStore(config.dataDir, { db, persistence });
}

export function registerPrivacyRoutes(
  app: express.Express,
  deps: {
    config: AppConfig;
    repo: MarketplaceRepository;
    requireAuth: express.RequestHandler;
    requireAdmin?: express.RequestHandler;
    db?: AppDatabase;
    deletionStore?: PrivacyDeletionRequestStore;
    aiConversationStore?: AiConversationStore;
  }
): void {
  const { repo, requireAuth, config } = deps;
  const deletionStore = deps.deletionStore ?? createPrivacyDeletionRequestStore(config, deps.db);
  const aiStore =
    deps.aiConversationStore ??
    new AiConversationStore(config.dataDir, {
      db: deps.db,
      persistence: config.storageBackend === 'postgres' && deps.db ? 'postgres' : 'json',
    });

  app.get(
    '/api/v1/me/privacy/export',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = authUser(req);
      if (!user?.id) return res.status(401).json({ error: 'غير مصرح', code: 'unauthorized' });
      const full = await repo.findUserById(user.id);
      if (!full) return res.status(404).json({ error: 'غير موجود' });
      res.setHeader('Cache-Control', 'no-store');
      res.json(
        await collectPrivacyExportForUser({
          repo,
          user: full,
          aiStore,
        })
      );
    })
  );

  app.get(
    '/api/v1/me/privacy/deletion-request',
    requireAuth,
    asyncHandler(async (req, res) => {
      await deletionStore.ready;
      const user = authUser(req);
      if (!user?.id) return res.status(401).json({ error: 'غير مصرح', code: 'unauthorized' });
      const active = deletionStore.findActiveForUser(user.id);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ request: active });
    })
  );

  app.post(
    '/api/v1/me/privacy/deletion-request',
    requireAuth,
    asyncHandler(async (req, res) => {
      await deletionStore.ready;
      const user = authUser(req);
      if (!user?.id) return res.status(401).json({ error: 'غير مصرح', code: 'unauthorized' });
      if (!isAccountDeletionWorkerEnabled()) {
        return res.status(503).json({
          error: 'طلب الحذف غير مفعّل في هذا البيء',
          code: 'deletion_worker_disabled',
          designDoc:
            'docs/audit/remediation/rifad-phase-011-privacy-compliance/11_ACCOUNT_DELETION_RETENTION_DESIGN.md',
        });
      }
      if (isPrivacyLegalHoldActive()) {
        return res.status(423).json({
          error: 'الحذف موقوف بسبب تعليق قانوني',
          code: 'legal_hold_active',
        });
      }
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 500) : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string'
          ? req.body.idempotencyKey.slice(0, 120)
          : `user:${user.id}`;
      const record = deletionStore.createRequest({ userId: user.id, reason, idempotencyKey });
      res.status(record.status === 'submitted' ? 201 : 200).json({ request: record });
    })
  );

  app.post(
    '/api/v1/me/privacy/deletion-request/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      await deletionStore.ready;
      const user = authUser(req);
      if (!user?.id) return res.status(401).json({ error: 'غير مصرح', code: 'unauthorized' });
      const active = deletionStore.findActiveForUser(user.id);
      if (!active) return res.status(404).json({ error: 'لا يوجد طلب نشط', code: 'not_found' });
      try {
        const updated = deletionStore.transition({
          id: active.id,
          toStatus: 'cancelled',
          actorType: 'user',
          actorId: user.id,
        });
        return res.json({ request: updated });
      } catch {
        return res.status(409).json({ error: 'لا يمكن الإلغاء', code: 'invalid_transition' });
      }
    })
  );

  if (deps.requireAdmin) {
    const requireAdmin = deps.requireAdmin;
    app.get(
      '/api/v1/admin/privacy/deletion-requests',
      requireAdmin,
      asyncHandler(async (_req, res) => {
        await deletionStore.ready;
        res.setHeader('Cache-Control', 'no-store');
        res.json({ requests: deletionStore.listAll() });
      })
    );

    app.post(
      '/api/v1/admin/privacy/deletion-requests/:id/transition',
      requireAdmin,
      asyncHandler(async (req, res) => {
        await deletionStore.ready;
        const admin = authUser(req);
        const toStatus = req.body?.toStatus as DeletionRequestStatus;
        if (!toStatus) {
          return res.status(400).json({ error: 'حالة مطلوبة', code: 'missing_status' });
        }
        const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : undefined;
        const scheduledFor =
          typeof req.body?.scheduledFor === 'string' ? req.body.scheduledFor : undefined;
        try {
          const updated = deletionStore.transition({
            id: req.params.id,
            toStatus,
            actorType: 'admin',
            actorId: admin?.id,
            note,
            scheduledFor: scheduledFor ?? null,
          });
          if (!updated) return res.status(404).json({ error: 'غير موجود', code: 'not_found' });

          if (toStatus === 'scheduled' && req.body?.runSyntheticEngine === true) {
            const engine = await runSyntheticAccountDeletion({
              repo,
              store: deletionStore,
              requestId: updated.id,
              adminId: admin?.id,
            });
            return res.json({ request: deletionStore.getById(updated.id), engine });
          }

          return res.json({ request: updated });
        } catch {
          return res.status(409).json({ error: 'انتقال غير صالح', code: 'invalid_transition' });
        }
      })
    );
  }
}