import type express from 'express';
import { resolveActiveStaffRole } from '../adminEnterprise/adminRbacMiddleware';
import type { AdminEnterpriseStore } from '../adminEnterprise/enterpriseStore';
import { CMS_PERMISSIONS, roleHasPermission, type AdminPermission } from '../adminEnterprise/rbac';
import type { RateLimiter } from '../auth/rateLimit';
import { MediaUploadError, parseUploadRequest } from '../media';
import { parseHttpByteRange, type MediaStorageAdapter } from '../mediaStorage';
import { isCmsDocKey, type CmsActor, type CmsDocKey } from '../../src/lib/cms/types';
import { CmsHttpError, type Can, type CmsService } from './service';
import { CmsConflictError, CmsSchemaMissingError } from './store';

type AsyncHandler = (
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>
) => express.RequestHandler;

export interface CmsRouteDeps {
  cms: CmsService;
  enterpriseStore: AdminEnterpriseStore;
  mediaStorage: MediaStorageAdapter;
  asyncHandler: AsyncHandler;
  enforceRateLimit: (limiter: RateLimiter, key: string, res: express.Response, message: string) => Promise<boolean>;
  mediaLimiter: RateLimiter;
}

function actorOf(req: express.Request): CmsActor {
  const user = req.auth!.user;
  return { id: user.id, name: String(user.name || user.username || user.id).slice(0, 120) };
}

async function permissionsFor(req: express.Request, store: AdminEnterpriseStore): Promise<{ can: Can; granted: AdminPermission[]; role: string }> {
  if (!req.auth?.user || req.auth.user.role !== 'admin') {
    return { can: () => false, granted: [], role: 'none' };
  }
  const role = await resolveActiveStaffRole(store, req.auth.user.id);
  const can: Can = (p) => roleHasPermission(role, p);
  return { can, granted: CMS_PERMISSIONS.filter((p) => can(p)), role };
}

function docKeyParam(req: express.Request): CmsDocKey {
  const key = String(req.params.key || '');
  if (!isCmsDocKey(key)) throw new CmsHttpError(404, 'قسم المحتوى غير معروف', 'cms_unknown_doc');
  return key;
}

function intField(value: unknown, field: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new CmsHttpError(400, `قيمة ${field} غير صالحة`, 'cms_bad_request');
  return n;
}

function requireConfirm(req: express.Request) {
  if (req.body?.confirm !== true) {
    throw new CmsHttpError(400, 'هذا الإجراء يتطلب تأكيداً صريحاً', 'cms_confirmation_required');
  }
}

function sendError(res: express.Response, err: unknown): boolean {
  if (err instanceof CmsHttpError) {
    res.status(err.status).json({ error: err.message, code: err.code, ...err.extra });
    return true;
  }
  if (err instanceof CmsConflictError) {
    res.status(409).json({ error: err.message, code: 'cms_conflict', currentRevision: err.currentRevision });
    return true;
  }
  if (err instanceof CmsSchemaMissingError) {
    res.status(503).json({ error: 'جداول نظام المحتوى غير مهيأة', code: 'cms_schema_missing' });
    return true;
  }
  if (err instanceof MediaUploadError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return true;
  }
  return false;
}

export function registerCmsRoutes(app: express.Express, deps: CmsRouteDeps): void {
  const { cms, asyncHandler } = deps;
  const wrap = (fn: (req: express.Request, res: express.Response) => Promise<unknown>): express.RequestHandler =>
    asyncHandler(async (req, res, next) => {
      try {
        await fn(req, res);
      } catch (err) {
        if (!sendError(res, err)) next(err);
      }
    });

  /* ------------------------------------------------------------------ Public */

  app.get(
    '/api/v1/cms/public',
    wrap(async (req, res) => {
      const { payload, etag } = await cms.getPublicConfig();
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('ETag', etag);
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      res.json({ config: payload });
    })
  );

  const serveMedia = wrap(async (req, res) => {
    const id = String(req.params.id || '');
    const file = String(req.params.file || 'original');
    const resolved = await cms.resolveMediaFile(id, file);
    if (!resolved) {
      res.status(404).json({ error: 'الملف غير موجود', code: 'not_found' });
      return;
    }
    const isPublic = await cms.isPublicMedia(id);
    if (!isPublic) {
      const { can } = await permissionsFor(req, deps.enterpriseStore);
      if (!can('cms:view')) {
        res.status(404).json({ error: 'الملف غير موجود', code: 'not_found' });
        return;
      }
    }
    const ref = cms.mediaObjectRef(resolved.rec, resolved.objectKey);
    const head = await deps.mediaStorage.headObject(ref).catch(() => ({ exists: false }) as { exists: boolean; sizeBytes?: number });
    if (!head.exists) {
      res.status(404).json({ error: 'الملف غير موجود', code: 'not_found' });
      return;
    }
    const total = head.sizeBytes ?? resolved.bytes;
    const range = parseHttpByteRange(req.headers.range, total);
    if (!range.ok) {
      res.setHeader('Content-Range', `bytes */${total}`);
      res.status(416).end();
      return;
    }
    const versioned = typeof req.query.v === 'string' && req.query.v === resolved.rec.sha256.slice(0, 12);
    res.setHeader('Content-Type', resolved.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader(
      'Cache-Control',
      !isPublic ? 'private, no-store' : versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=300'
    );
    res.setHeader('ETag', `"${resolved.rec.sha256.slice(0, 32)}-${file}"`);
    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', String(total));
      res.status(200).end();
      return;
    }
    const obj = await deps.mediaStorage.getObjectStream(ref, range.isPartial ? { start: range.start, end: range.end } : undefined);
    if (!obj) {
      res.status(404).json({ error: 'الملف غير موجود', code: 'not_found' });
      return;
    }
    if (obj.isPartial) {
      res.status(206);
      res.setHeader('Content-Range', `bytes ${obj.start}-${obj.end}/${obj.totalBytes}`);
      res.setHeader('Content-Length', String(obj.contentLength));
    } else {
      res.status(200);
      res.setHeader('Content-Length', String(obj.totalBytes));
    }
    obj.stream.on('error', () => res.destroy());
    obj.stream.pipe(res);
  });
  app.get('/api/v1/cms/media/:id/:file', serveMedia);
  app.head('/api/v1/cms/media/:id/:file', serveMedia);

  /* ------------------------------------------------------------------- Admin */

  const admin = '/api/v1/admin/cms';
  const ctx = async (req: express.Request) => ({ actor: actorOf(req), ...(await permissionsFor(req, deps.enterpriseStore)) });

  app.get(
    `${admin}/me`,
    wrap(async (req, res) => {
      const { granted, role } = await ctx(req);
      res.json({ staffRole: role, permissions: granted, schemaReady: cms.schemaReady });
    })
  );

  app.get(
    `${admin}/overview`,
    wrap(async (_req, res) => {
      res.json(await cms.overview());
    })
  );

  app.get(
    `${admin}/documents`,
    wrap(async (_req, res) => {
      res.json({ documents: await cms.listMeta() });
    })
  );

  app.get(
    `${admin}/documents/:key`,
    wrap(async (req, res) => {
      res.json(await cms.getAdminDoc(docKeyParam(req)));
    })
  );

  app.put(
    `${admin}/documents/:key/draft`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      const { actor, can } = await ctx(req);
      res.json(await cms.saveDraft(key, req.body?.draft, intField(req.body?.baseRevision, 'baseRevision'), actor, can));
    })
  );

  app.post(
    `${admin}/documents/:key/discard`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      const { actor, can } = await ctx(req);
      res.json({ meta: await cms.discardDraft(key, intField(req.body?.baseRevision, 'baseRevision'), actor, can) });
    })
  );

  app.post(
    `${admin}/documents/:key/reset-default`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      requireConfirm(req);
      const { actor, can } = await ctx(req);
      res.json(await cms.resetDraftToDefault(key, intField(req.body?.baseRevision, 'baseRevision'), actor, can));
    })
  );

  app.post(
    `${admin}/documents/:key/publish`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      requireConfirm(req);
      const { actor, can } = await ctx(req);
      const note = typeof req.body?.note === 'string' ? req.body.note : '';
      res.json(await cms.publish(key, intField(req.body?.expectedDraftRevision, 'expectedDraftRevision'), note, actor, can));
    })
  );

  app.post(
    `${admin}/documents/:key/unpublish`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      requireConfirm(req);
      const { actor, can } = await ctx(req);
      res.json(await cms.unpublish(key, actor, can));
    })
  );

  app.post(
    `${admin}/documents/:key/schedule`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      const { actor, can } = await ctx(req);
      const note = typeof req.body?.note === 'string' ? req.body.note : '';
      const schedule = await cms.schedule(
        key,
        req.body?.runAt,
        intField(req.body?.expectedDraftRevision, 'expectedDraftRevision'),
        note,
        actor,
        can
      );
      res.status(201).json({ schedule });
    })
  );

  app.get(
    `${admin}/documents/:key/revisions`,
    wrap(async (req, res) => {
      res.json({ revisions: await cms.listRevisions(docKeyParam(req), Number(req.query.limit) || 50) });
    })
  );

  app.get(
    `${admin}/documents/:key/compare`,
    wrap(async (req, res) => {
      const key = docKeyParam(req);
      const left = typeof req.query.left === 'string' ? req.query.left : 'published';
      const right = typeof req.query.right === 'string' ? req.query.right : 'draft';
      res.json(await cms.compare(key, left.slice(0, 64), right.slice(0, 64)));
    })
  );

  app.get(
    `${admin}/revisions`,
    wrap(async (req, res) => {
      res.json({ revisions: await cms.listRevisions(null, Number(req.query.limit) || 100) });
    })
  );

  app.get(
    `${admin}/revisions/:id`,
    wrap(async (req, res) => {
      res.json({ revision: await cms.getRevision(String(req.params.id || '').slice(0, 64)) });
    })
  );

  app.post(
    `${admin}/revisions/:id/restore`,
    wrap(async (req, res) => {
      requireConfirm(req);
      const mode = req.body?.mode === 'publish' ? 'publish' : 'draft';
      const { actor, can } = await ctx(req);
      res.json(await cms.restore(String(req.params.id || '').slice(0, 64), mode, actor, can));
    })
  );

  app.get(
    `${admin}/schedules`,
    wrap(async (_req, res) => {
      res.json({ schedules: await cms.listSchedules(), timezone: 'Asia/Riyadh' });
    })
  );

  app.post(
    `${admin}/schedules/:id/cancel`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      res.json({ schedule: await cms.cancelSchedule(String(req.params.id || '').slice(0, 64), actor, can) });
    })
  );

  app.get(
    `${admin}/preview`,
    wrap(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store, private');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      const at = typeof req.query.at === 'string' ? req.query.at : undefined;
      res.json({ config: await cms.getPreviewConfig(at) });
    })
  );

  app.get(
    `${admin}/media`,
    wrap(async (req, res) => {
      res.json(
        await cms.listMedia({
          folder: typeof req.query.folder === 'string' ? req.query.folder : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          limit: Number(req.query.limit) || 60,
          offset: Number(req.query.offset) || 0,
        })
      );
    })
  );

  const uploadGuard = async (req: express.Request, res: express.Response) =>
    deps.enforceRateLimit(deps.mediaLimiter, `cms-media:${req.auth!.user.id}`, res, 'تجاوزت الحد المسموح لرفع الصور مؤقتاً، حاول بعد قليل');

  app.post(
    `${admin}/media`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      if (!can('cms:media')) throw new CmsHttpError(403, 'لا تملك صلاحية رفع الوسائط', 'cms_forbidden', { required: 'cms:media' });
      if (!(await uploadGuard(req, res))) return;
      const parsed = await parseUploadRequest(req);
      const result = await cms.uploadMedia({
        bytes: parsed.bytes,
        filename: parsed.filename,
        folder: req.query.folder,
        altAr: req.query.altAr,
        altEn: req.query.altEn,
        title: req.query.title,
        actor,
        can,
      });
      res.status(result.duplicate ? 200 : 201).json(result);
    })
  );

  app.post(
    `${admin}/media/:id/variants`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      if (!can('cms:media')) throw new CmsHttpError(403, 'لا تملك صلاحية رفع الوسائط', 'cms_forbidden', { required: 'cms:media' });
      if (!(await uploadGuard(req, res))) return;
      const parsed = await parseUploadRequest(req);
      res.json({ media: await cms.addVariant(String(req.params.id), parsed.bytes, Number(req.query.width), actor, can) });
    })
  );

  app.post(
    `${admin}/media/:id/replace`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      if (!can('cms:media')) throw new CmsHttpError(403, 'لا تملك صلاحية رفع الوسائط', 'cms_forbidden', { required: 'cms:media' });
      if (!(await uploadGuard(req, res))) return;
      const parsed = await parseUploadRequest(req);
      res.json({ media: await cms.replaceMedia(String(req.params.id), parsed.bytes, parsed.filename, actor, can) });
    })
  );

  app.patch(
    `${admin}/media/:id`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      res.json({ media: await cms.updateMediaMeta(String(req.params.id), req.body || {}, actor, can) });
    })
  );

  app.post(
    `${admin}/media/:id/archive`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      res.json({ media: await cms.setMediaArchived(String(req.params.id), true, actor, can) });
    })
  );

  app.post(
    `${admin}/media/:id/restore`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      res.json({ media: await cms.setMediaArchived(String(req.params.id), false, actor, can) });
    })
  );

  app.delete(
    `${admin}/media/:id`,
    wrap(async (req, res) => {
      const { actor, can } = await ctx(req);
      res.json(await cms.deleteMedia(String(req.params.id), actor, can));
    })
  );

  app.get(
    `${admin}/media/:id/usage`,
    wrap(async (req, res) => {
      res.json({ usage: await cms.mediaUsage(String(req.params.id)) });
    })
  );

  app.get(
    `${admin}/audit`,
    wrap(async (req, res) => {
      res.json(await cms.listAudit(Number(req.query.limit) || 50, Number(req.query.offset) || 0));
    })
  );
}

/** Same-origin framing for authenticated CMS preview frames only; every other response keeps DENY. */
export function cmsPreviewFrameHeaders(): express.RequestHandler {
  return (req, res, next) => {
    if (req.method === 'GET' && req.query.cms_preview === '1' && !req.path.startsWith('/api')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
      if (res.getHeader('X-Frame-Options')) res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      const csp = res.getHeader('Content-Security-Policy');
      if (typeof csp === 'string') {
        res.setHeader('Content-Security-Policy', csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
      }
    }
    next();
  };
}
