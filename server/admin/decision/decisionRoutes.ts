import express from 'express';
import {
  AdminDecisionService,
  DecisionPersistenceError,
  DecisionScenarioValidationError,
  AdminDecisionServiceError,
} from './decisionService';

function handleError(err: unknown, res: express.Response, next: express.NextFunction) {
  if (err instanceof AdminDecisionServiceError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err instanceof DecisionScenarioValidationError) {
    return res.status(400).json({ error: err.message, code: err.code });
  }
  if (err instanceof DecisionPersistenceError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  next(err);
}

export function createAdminDecisionRouter(service: AdminDecisionService): express.Router {
  const router = express.Router();

  router.get('/overview', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ overview: await service.getOverview(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/metrics/catalog', (_req, res) => {
    res.json({ catalog: service.listMetricCatalog() });
  });

  router.get('/metrics', async (_req, res, next) => {
    try {
      res.json({ metrics: await service.getMetrics() });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/insights/catalog', (_req, res) => {
    res.json({ rules: service.listInsightRules() });
  });

  router.get('/insights', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ insights: await service.getInsights(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/forecast', async (_req, res, next) => {
    try {
      res.json({ forecast: await service.getForecast() });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/priorities', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ priorities: await service.getPriorities(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/scenarios/preview', (req, res, next) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      res.json({ preview: service.previewScenario(body.sales) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/scenarios', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const scenario = service.saveScenario(userId, {
        nameAr: String(body.nameAr || ''),
        nameEn: String(body.nameEn || ''),
        sales: body.sales,
      });
      res.status(201).json({ scenario });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/scenarios', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ scenarios: service.listScenarios(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  return router;
}