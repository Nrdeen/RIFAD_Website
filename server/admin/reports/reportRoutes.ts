import express from 'express';
import {
  AdminReportJobPersistenceError,
  AdminReportService,
  AdminReportServiceError,
} from './reportService';
import {
  AdminReportSchedulePersistenceError,
  AdminReportScheduleService,
} from './reportScheduleService';
import type { AdminReportRecurrenceSpec } from './reportScheduleTypes';
import { parseAdminPeriodFromHttp } from '../../ai/admin/adminService';
import type { AdminReportFormat, AdminReportTypeId, CustomReportSectionId } from './reportTypes';
import { ADMIN_REPORT_FORMATS, ADMIN_REPORT_TYPES, CUSTOM_REPORT_SECTION_IDS } from './reportTypes';

function handleError(err: unknown, res: express.Response, next: express.NextFunction) {
  if (err instanceof AdminReportServiceError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err instanceof AdminReportJobPersistenceError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  if (err instanceof AdminReportSchedulePersistenceError) {
    return res.status(503).json({ error: err.message, code: err.code });
  }
  next(err);
}

function isReportType(v: unknown): v is AdminReportTypeId {
  return typeof v === 'string' && (ADMIN_REPORT_TYPES as readonly string[]).includes(v);
}

function isFormat(v: unknown): v is AdminReportFormat {
  return typeof v === 'string' && (ADMIN_REPORT_FORMATS as readonly string[]).includes(v);
}

function isRecurrence(body: unknown): body is AdminReportRecurrenceSpec {
  if (!body || typeof body !== 'object') return false;
  const k = (body as { kind?: unknown }).kind;
  return typeof k === 'string';
}

export function createAdminReportsRouter(
  service: AdminReportService,
  scheduleService?: AdminReportScheduleService
): express.Router {
  const router = express.Router();

  router.get('/capabilities', (_req, res) => {
    res.json({ capabilities: service.getCapabilities() });
  });

  router.post('/intent/preview', (req, res, next) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      res.json({ preview: service.previewIntent(body) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/jobs', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      res.json({ jobs: service.listJobs(userId) });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.post('/jobs', async (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      if (!isReportType(body.reportType)) {
        return res.status(400).json({ error: 'نوع التقرير غير صالح', code: 'invalid_report_type' });
      }
      if (!isFormat(body.format)) {
        return res.status(400).json({ error: 'صيغة غير صالحة', code: 'invalid_format' });
      }
      const locale = body.locale === 'en' ? 'en' : body.locale === 'ar' ? 'ar' : null;
      if (!locale) return res.status(400).json({ error: 'اللغة مطلوبة', code: 'locale_required' });
      const period = parseAdminPeriodFromHttp(body) as import('../../ai/admin/adminPeriodEngine').AdminPeriodRequest;
      const customSectionIds = Array.isArray(body.customSectionIds)
        ? body.customSectionIds.filter(
            (s): s is CustomReportSectionId =>
              typeof s === 'string' && (CUSTOM_REPORT_SECTION_IDS as readonly string[]).includes(s)
          )
        : undefined;
      const job = await service.createJob({
        adminUserId: userId,
        reportType: body.reportType,
        format: body.format,
        locale,
        period,
        confirmed: body.confirmed === true,
        customSectionIds,
        idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey.slice(0, 64) : undefined,
        includeNarrative: body.includeNarrative === true,
      });
      res.status(201).json({ job });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/jobs/:id', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const job = service.getJob(userId, req.params.id);
      if (!job) return res.status(404).json({ error: 'التقرير غير موجود', code: 'not_found' });
      res.json({ job });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/jobs/:id/metadata', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const job = service.getJob(userId, req.params.id);
      if (!job) return res.status(404).json({ error: 'التقرير غير موجود', code: 'not_found' });
      res.json({ metadata: job });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/jobs/:id/preview', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const snapshot = service.previewSnapshot(userId, req.params.id);
      if (!snapshot) return res.status(404).json({ error: 'لا توجد لقطة', code: 'not_found' });
      res.json({ snapshot });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.get('/jobs/:id/download', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const formatRaw = typeof req.query.format === 'string' ? req.query.format : '';
      if (!isFormat(formatRaw)) {
        return res.status(400).json({ error: 'صيغة التنزيل غير صالحة', code: 'invalid_format' });
      }
      const opened = service.openDownload(userId, req.params.id, formatRaw);
      if (!opened) return res.status(404).json({ error: 'الملف غير متاح', code: 'not_found' });
      const mime =
        formatRaw === 'pdf'
          ? 'application/pdf'
          : formatRaw === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv; charset=utf-8';
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="mirbah-report-${req.params.id.slice(0, 8)}.${formatRaw === 'xlsx' ? 'xlsx' : formatRaw}"`);
      opened.stream.pipe(res);
    } catch (e) {
      handleError(e, res, next);
    }
  });

  router.delete('/jobs/:id', (req, res, next) => {
    try {
      const userId = String(req.auth!.user!.id);
      const deleted = service.deleteJob(userId, req.params.id);
      if (!deleted) return res.status(404).json({ error: 'التقرير غير موجود', code: 'not_found' });
      res.json({ deleted: true });
    } catch (e) {
      handleError(e, res, next);
    }
  });

  if (scheduleService) {
    router.post('/schedules/intent/preview', (req, res, next) => {
      try {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        res.json({ preview: scheduleService.previewIntent(body) });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.get('/schedules', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        res.json({ schedules: scheduleService.list(userId) });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.post('/schedules', async (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        if (!isReportType(body.reportType) || !isFormat(body.format)) {
          return res.status(400).json({ error: 'بيانات غير صالحة', code: 'invalid_schedule' });
        }
        const locale = body.locale === 'en' ? 'en' : body.locale === 'ar' ? 'ar' : null;
        if (!locale) return res.status(400).json({ error: 'اللغة مطلوبة', code: 'locale_required' });
        if (!isRecurrence(body.recurrence)) {
          return res.status(400).json({ error: 'التكرار مطلوب', code: 'recurrence_required' });
        }
        const period = parseAdminPeriodFromHttp(body) as import('../../ai/admin/adminPeriodEngine').AdminPeriodRequest;
        const schedule = await scheduleService.create({
          adminUserId: userId,
          nameAr: String(body.nameAr || ''),
          nameEn: String(body.nameEn || ''),
          reportType: body.reportType,
          format: body.format,
          locale,
          recurrence: body.recurrence,
          period,
          includeExecutiveBrief: body.includeExecutiveBrief === true,
          confirmed: body.confirmed === true,
        });
        res.status(201).json({ schedule });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.get('/schedules/:id', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const schedule = scheduleService.get(userId, req.params.id);
        if (!schedule) return res.status(404).json({ error: 'الجدول غير موجود', code: 'not_found' });
        res.json({ schedule });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.patch('/schedules/:id', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        const schedule = scheduleService.update(userId, req.params.id, {
          nameAr: typeof body.nameAr === 'string' ? body.nameAr : undefined,
          nameEn: typeof body.nameEn === 'string' ? body.nameEn : undefined,
          status: body.status === 'paused' || body.status === 'active' ? body.status : undefined,
          recurrence: isRecurrence(body.recurrence) ? body.recurrence : undefined,
          confirmed: body.confirmed === true,
        });
        res.json({ schedule });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.delete('/schedules/:id', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        const deleted = scheduleService.delete(userId, req.params.id, body.confirmed === true);
        if (!deleted) return res.status(404).json({ error: 'الجدول غير موجود', code: 'not_found' });
        res.json({ deleted: true });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.post('/schedules/:id/run-now', async (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        const result = await scheduleService.runNow(userId, req.params.id, body.confirmed === true);
        res.json(result);
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.get('/schedules/:id/executions', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        res.json({ executions: scheduleService.listExecutions(userId, req.params.id) });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.post('/schedules/recurrence/preview', (req, res, next) => {
      try {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        if (!isRecurrence(body.recurrence)) {
          return res.status(400).json({ error: 'التكرار مطلوب', code: 'recurrence_required' });
        }
        res.json({ preview: scheduleService.previewNextRun(body.recurrence) });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.get('/schedule-notifications', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        res.json({ notifications: scheduleService.listNotifications(userId) });
      } catch (e) {
        handleError(e, res, next);
      }
    });

    router.post('/schedule-notifications/:id/read', (req, res, next) => {
      try {
        const userId = String(req.auth!.user!.id);
        const ok = scheduleService.markNotificationRead(userId, req.params.id);
        if (!ok) return res.status(404).json({ error: 'غير موجود', code: 'not_found' });
        res.json({ read: true });
      } catch (e) {
        handleError(e, res, next);
      }
    });
  }

  return router;
}