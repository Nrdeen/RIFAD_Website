import type express from 'express';
import type { RateLimiter } from '../auth/rateLimit';
import { ValidationError } from '../validation';
import { validateOptionalText, validateRequiredText } from '../validation';
import type { NewsletterService } from './service';
import { NEWSLETTER_POLICY_VERSION } from './types';

type AsyncHandler = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) => Promise<void>;

export interface NewsletterRoutesDeps {
  app: express.Express;
  service: NewsletterService;
  asyncHandler: (fn: AsyncHandler) => express.RequestHandler;
  enforceRateLimit: (
    limiter: RateLimiter,
    key: string,
    res: express.Response,
    message: string
  ) => Promise<boolean>;
  newsletterLimiter: RateLimiter;
  requireAdmin: express.RequestHandler;
  recordAdminAudit?: (params: {
    actorUserId: string;
    eventType: string;
    payload: Record<string, unknown>;
  }) => Promise<void>;
}

export function registerNewsletterRoutes(deps: NewsletterRoutesDeps): void {
  const { app, service, asyncHandler, enforceRateLimit, newsletterLimiter, requireAdmin } = deps;

  app.post(
    '/api/v1/newsletter',
    asyncHandler(async (req, res) => {
      const honeypot =
        (typeof req.body?.website === 'string' && req.body.website.trim()) ||
        (typeof req.body?.hp === 'string' && req.body.hp.trim()) ||
        '';
      if (honeypot.length > 0) {
        throw new ValidationError(400, 'تعذر إرسال الطلب: تم رصد إدخال غير صالح');
      }

      const rateKey = `newsletter:${req.auth?.user?.id || req.ip || 'anon'}`;
      if (
        !(await enforceRateLimit(
          newsletterLimiter,
          rateKey,
          res,
          'تجاوزت الحد المسموح لمحاولات الاشتراك مؤقتاً، حاول بعد قليل'
        ))
      ) {
        return;
      }

      const validatedEmail = validateRequiredText(req.body?.email, {
        label: 'البريد الإلكتروني',
        minLength: 5,
        maxLength: 190,
      });
      const consent = req.body?.consent === true || req.body?.consent === 'true';
      const policyVersion =
        typeof req.body?.policyVersion === 'string' ? req.body.policyVersion.trim() : '';

      const source =
        validateOptionalText(req.body?.source, { label: 'المصدر', maxLength: 40 }) || 'home';

      try {
        const result = await service.subscribePublic({
          email: validatedEmail,
          source,
          consent,
          policyVersion: policyVersion || NEWSLETTER_POLICY_VERSION,
          userId: req.auth?.user?.id ?? null,
        });
        const generic = {
          ok: true as const,
          email: result.email,
          pendingConfirmation: result.state === 'pending_confirmation' || result.state === 'reactivated_pending',
          alreadySubscribed: result.state === 'already_active',
          policyVersion: NEWSLETTER_POLICY_VERSION,
        };
        res.status(result.state === 'already_active' ? 200 : 201).json(generic);
      } catch (err: unknown) {
        const code = (err as { code?: string }).code;
        if (code === 'invalid_email') throw new ValidationError(400, 'يرجى إدخال بريد إلكتروني صحيح');
        if (code === 'consent_required') throw new ValidationError(400, 'يجب الموافقة على سياسة الاشتراك');
        if (code === 'policy_version') throw new ValidationError(400, 'إصدار سياسة الاشتراك غير صالح');
        if (code === 'email_unavailable') {
          res.status(503).json({
            error: 'تعذر إرسال رسالة التأكيد حالياً',
            code: 'email_unavailable',
          });
          return;
        }
        throw err;
      }
    })
  );

  app.get(
    '/api/v1/newsletter/confirm',
    asyncHandler(async (req, res) => {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      if (!token) throw new ValidationError(400, 'رمز التأكيد مطلوب');
      const outcome = await service.confirmSubscription(token);
      res.json({ ok: outcome === 'confirmed', confirmed: outcome === 'confirmed' });
    })
  );

  app.get(
    '/api/v1/newsletter/unsubscribe',
    asyncHandler(async (req, res) => {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      if (!token) throw new ValidationError(400, 'رمز إلغاء الاشتراك مطلوب');
      const valid = await service.previewUnsubscribeToken(token);
      res.json({ ok: valid === 'valid', tokenValid: valid === 'valid', unsubscribed: false });
    })
  );

  app.post(
    '/api/v1/newsletter/unsubscribe',
    asyncHandler(async (req, res) => {
      const token =
        (typeof req.body?.token === 'string' && req.body.token.trim()) ||
        (typeof req.query.token === 'string' && req.query.token.trim()) ||
        '';
      if (!token) throw new ValidationError(400, 'رمز إلغاء الاشتراك مطلوب');
      const outcome = await service.unsubscribe(token);
      res.json({ ok: outcome === 'ok', unsubscribed: outcome === 'ok' });
    })
  );

  app.get(
    '/api/v1/newsletter/policy',
    asyncHandler(async (_req, res) => {
      res.json({ version: NEWSLETTER_POLICY_VERSION });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ overview: await service.overviewMetrics() });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/subscribers',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      const page = await service.listSubscribersForAdmin({
        status: status as 'all',
        q,
        limit,
        offset,
      });
      res.json(page);
    })
  );

  app.get(
    '/api/v1/admin/newsletter/subscribers/consent',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const email = typeof req.query.email === 'string' ? req.query.email.trim() : '';
      if (!email) throw new ValidationError(400, 'البريد مطلوب');
      const events = await service.consentHistoryForAdmin(email);
      res.json({ email, events });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/subscribers/export.csv',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
      const page = await service.listSubscribersForAdmin({
        status: status as 'all',
        q: '',
        limit: 10_000,
        offset: 0,
      });
      const csv = service.exportSubscribersCsv(page.subscribers);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.csv"');
      res.send(csv);
    })
  );

  app.get(
    '/api/v1/admin/newsletter/subscribers/export.xlsx',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { buildSubscribersXlsxBuffer } = await import('./exportSubscribersXlsx');
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
      const page = await service.listSubscribersForAdmin({
        status: status as 'all',
        q: '',
        limit: 10_000,
        offset: 0,
      });
      const buf = await buildSubscribersXlsxBuffer(page.subscribers);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.xlsx"');
      res.send(buf);
    })
  );

  app.get(
    '/api/v1/admin/newsletter/campaigns',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const campaigns = await service.listCampaigns();
      res.json({ campaigns });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/templates',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ templates: await service.listTemplates() });
    })
  );

  app.post(
    '/api/v1/admin/newsletter/templates',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const now = new Date().toISOString();
      const id = typeof req.body?.id === 'string' && req.body.id.trim() ? req.body.id.trim() : `ntpl_${Date.now()}`;
      const row = await service.saveTemplate({
        id,
        name: validateRequiredText(req.body?.name, { label: 'اسم القالب', minLength: 2, maxLength: 120 }),
        locale: req.body?.locale === 'en' ? 'en' : 'ar',
        subject: String(req.body?.subject || ''),
        htmlBody: String(req.body?.htmlBody || ''),
        textBody: String(req.body?.textBody || ''),
        direction: req.body?.direction === 'ltr' ? 'ltr' : 'rtl',
        createdAt: now,
        updatedAt: now,
      });
      res.status(201).json({ template: row });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/deliveries',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      res.json({ deliveries: await service.listRecentDeliveries(limit) });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/recipients/count',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const count = await service.eligibleRecipientCount(['active']);
      res.json({ activeCount: count });
    })
  );

  app.patch(
    '/api/v1/admin/newsletter/campaigns/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      const row = await service.updateCampaignDraft(
        id,
        {
          name: req.body?.name,
          subjectAr: req.body?.subjectAr,
          subjectEn: req.body?.subjectEn,
          htmlAr: req.body?.htmlAr,
          htmlEn: req.body?.htmlEn,
          textAr: req.body?.textAr,
          textEn: req.body?.textEn,
          templateId: req.body?.templateId,
          recipientFilter: req.body?.recipientFilter,
        },
        req.auth!.user.id
      );
      res.json({ campaign: row });
    })
  );

  app.post(
    '/api/v1/admin/newsletter/campaigns',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const name = validateRequiredText(req.body?.name, { label: 'اسم الحملة', minLength: 2, maxLength: 160 });
      const row = await service.saveCampaignDraft(
        {
          name,
          subjectAr: String(req.body?.subjectAr || ''),
          subjectEn: String(req.body?.subjectEn || ''),
          htmlAr: String(req.body?.htmlAr || ''),
          htmlEn: String(req.body?.htmlEn || ''),
          textAr: String(req.body?.textAr || ''),
          textEn: String(req.body?.textEn || ''),
          recipientFilter: req.body?.recipientFilter,
        },
        req.auth!.user.id
      );
      await deps.recordAdminAudit?.({
        actorUserId: req.auth!.user.id,
        eventType: 'newsletter_campaign_create',
        payload: { campaignId: row.id },
      });
      res.status(201).json({ campaign: row });
    })
  );

  app.post(
    '/api/v1/admin/newsletter/campaigns/:id/send',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      const confirmed = req.body?.confirmed === true;
      const version = Number(req.body?.version);
      const recipientCount = Number(req.body?.recipientCount);
      try {
        const result = await service.sendCampaign(
          id,
          { confirmed, version, recipientCount },
          req.auth!.user.id
        );
        await deps.recordAdminAudit?.({
          actorUserId: req.auth!.user.id,
          eventType: 'newsletter_campaign_send',
          payload: { campaignId: id, ...result },
        });
        res.json({ ok: true, ...result });
      } catch (err: unknown) {
        const code = (err as { code?: string }).code;
        if (code === 'email_unavailable') {
          res.status(503).json({ error: 'مزود البريد غير متاح', code });
          return;
        }
        if (code === 'confirm_required') throw new ValidationError(400, 'تأكيد الإرسال مطلوب');
        if (code === 'recipient_mismatch') throw new ValidationError(409, 'تغيّر عدد المستلمين — أعد التأكيد');
        if (code === 'stale_confirm') throw new ValidationError(409, 'إصدار التأكيد غير صالح');
        if (code === 'not_found') throw new ValidationError(404, 'الحملة غير موجودة');
        throw err;
      }
    })
  );

  app.post(
    '/api/v1/admin/newsletter/campaigns/:id/schedule',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      try {
        const campaign = await service.scheduleCampaign(
          id,
          {
            confirmed: req.body?.confirmed === true,
            version: Number(req.body?.version),
            recipientCount: Number(req.body?.recipientCount),
            scheduledAtRiyadh: String(req.body?.scheduledAtRiyadh || ''),
          },
          req.auth!.user.id
        );
        res.json({ campaign });
      } catch (err: unknown) {
        const code = (err as { code?: string }).code;
        if (code === 'schedule_past') throw new ValidationError(400, 'لا يمكن جدولة وقت في الماضي');
        if (code === 'invalid_schedule') throw new ValidationError(400, 'صيغة الجدولة غير صالحة');
        if (code === 'confirm_required') throw new ValidationError(400, 'تأكيد الجدولة مطلوب');
        throw err;
      }
    })
  );

  app.post(
    '/api/v1/admin/newsletter/campaigns/:id/cancel',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      await service.cancelScheduledCampaign(id, req.auth!.user.id);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/v1/admin/newsletter/campaigns/:id/stats',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      res.json({ stats: await service.campaignDeliveryStats(id) });
    })
  );

  app.post(
    '/api/v1/webhooks/newsletter/mock',
    asyncHandler(async (req, res) => {
      const outcome = await service.ingestProviderWebhook(req.body || {});
      res.status(outcome === 'duplicate' ? 200 : 202).json({ ok: true, outcome });
    })
  );
}