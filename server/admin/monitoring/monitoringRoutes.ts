import express from 'express';
import {
  AdminMonitoringPersistenceError,
  AdminMonitoringService,
  AdminMonitoringServiceError,
} from './monitoringService';

function handleError(err: unknown, res: express.Response, next: express.NextFunction) {
  if (err instanceof AdminMonitoringServiceError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err instanceof AdminMonitoringPersistenceError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  next(err);
}

export function createAdminMonitoringRouter(service: AdminMonitoringService): express.Router {
  const router = express.Router();

  router.get('/overview', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ overview: service.overview(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/health', (_req, res) => {
    const cfg = service.overview(String(_req.auth?.user?.id || 'anon'));
    res.json({
      ok: true,
      evaluatorEnabled: cfg.evaluatorEnabled,
      lastEvaluationAt: cfg.lastEvaluationAt,
    });
  });

  router.get('/rules', (_req, res) => {
    res.json({ rules: service.listRules() });
  });

  router.get('/alerts', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ alerts: service.listAlerts(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/alerts/:id', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const alert = service.getAlert(userId, req.params.id);
      if (!alert) return res.status(404).json({ error: 'التنبيه غير موجود', code: 'not_found' });
      res.json({ alert });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/history', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ alerts: service.listAlerts(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/evaluate', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const result = await service.runEvaluation(userId);
      await service.flush();
      res.json(result);
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/alerts/:id/acknowledge', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ alert: service.acknowledge(userId, req.params.id) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/alerts/:id/assign', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const assignee = typeof body.assigneeAdminId === 'string' ? body.assigneeAdminId : userId;
      res.json({ alert: service.assign(userId, req.params.id, assignee) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/alerts/:id/resolve', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ alert: service.resolve(userId, req.params.id) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/alerts/:id/dismiss', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ alert: service.dismiss(userId, req.params.id) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/notifications', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ notifications: service.listNotifications(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/notifications/:id/read', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const ok = service.markNotificationRead(userId, req.params.id);
      if (!ok) return res.status(404).json({ error: 'غير موجود', code: 'not_found' });
      res.json({ read: true });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  return router;
}