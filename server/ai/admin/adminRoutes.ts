import express from 'express';
import {
  AdminAiCommandService,
  AdminAiServiceError,
  parseAdminPeriodFromHttp,
} from './adminService';
import { AdminAiConversationPersistenceError } from './adminConversationsStore';

function handleError(err: unknown, res: express.Response, next: express.NextFunction) {
  if (err instanceof AdminAiServiceError) {
    if (err.retryAfterSeconds) res.setHeader('Retry-After', String(err.retryAfterSeconds));
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err instanceof AdminAiConversationPersistenceError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  next(err);
}

function periodFromReq(req: express.Request): ReturnType<typeof parseAdminPeriodFromHttp> {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const query = req.query as Record<string, unknown>;
  return parseAdminPeriodFromHttp({ ...query, ...body });
}

export function createAdminAiRouter(service: AdminAiCommandService): express.Router {
  const router = express.Router();

  router.get('/status', async (req, res, next) => {
    try {
      const userId = req.auth!.user!.id;
      res.json(await service.getStatus(String(userId)));
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/analytics', async (req, res, next) => {
    try {
      res.json({ snapshot: await service.getAnalyticsSnapshot(parseAdminPeriodFromHttp(req.query as Record<string, unknown>)) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/brief', async (req, res, next) => {
    try {
      res.json({ brief: await service.buildBrief(periodFromReq(req)) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/conversations', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ conversations: service.listConversations(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/conversations', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const conversation = service.createConversation(userId, req.body?.title);
      res.status(201).json({ conversation });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/conversations/:id', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const conv = service.getConversation(userId, req.params.id);
      if (!conv) return res.status(404).json({ error: 'المحادثة غير موجودة', code: 'not_found' });
      res.json({ conversation: conv });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.delete('/conversations/:id', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const deleted = service.deleteConversation(userId, req.params.id);
      if (!deleted) return res.status(404).json({ error: 'المحادثة غير موجودة', code: 'not_found' });
      res.json({ deleted: true });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/chat', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const body = req.body || {};
      const response = await service.chat({
        adminUserId: userId,
        message: body.message,
        history: Array.isArray(body.history) ? body.history : [],
        locale: body.locale === 'en' ? 'en' : 'ar',
        conversationId: typeof body.conversationId === 'string' ? body.conversationId : null,
        period: periodFromReq(req),
      });
      res.json(response);
    } catch (e) {
      handleError(e, res, next);
    }
  });

  return router;
}