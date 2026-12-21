import { ApiError, getCsrfToken } from '../api';
import type {
  CmsDocKey,
  CmsDocMap,
  CmsDocumentMeta,
  CmsMediaPublic,
  CmsPublicConfig,
  CmsRevisionSummary,
  CmsScheduleSummary,
  CmsValidationIssue,
} from './types';

export class CmsApiError extends ApiError {
  constructor(
    message: string,
    status: number,
    code: string | undefined,
    public readonly payload: Record<string, unknown>
  ) {
    super(message, status, code);
    this.name = 'CmsApiError';
  }

  get issues(): CmsValidationIssue[] {
    return Array.isArray(this.payload.issues) ? (this.payload.issues as CmsValidationIssue[]) : [];
  }
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function cmsFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  headers.set('Accept', 'application/json');
  if (init.body !== undefined && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const csrf = getCsrfToken();
  if (MUTATING.has(method) && csrf) headers.set('x-csrf-token', csrf);
  const res = await fetch(path, { ...init, method, headers, credentials: 'include' });
  if (!res.ok) {
    let payload: Record<string, unknown> = {};
    try {
      payload = (await res.json()) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    const message = (typeof payload.error === 'string' && payload.error) || `تعذر إتمام الطلب (${res.status})`;
    throw new CmsApiError(message, res.status, typeof payload.code === 'string' ? payload.code : undefined, payload);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (body: unknown) => JSON.stringify(body);

export interface AdminDoc<K extends CmsDocKey> {
  meta: CmsDocumentMeta;
  draft: CmsDocMap[K];
  published: CmsDocMap[K];
  defaults: CmsDocMap[K];
}

export interface AdminMedia extends CmsMediaPublic {
  folder: string;
  originalName: string;
  title: string;
  bytes: number;
  status: 'active' | 'archived';
  sha256: string;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string } | null;
  variantCount: number;
  historyCount: number;
  usage: Array<{ docKey: CmsDocKey; where: string; label: string }>;
}

export interface CmsAuditEvent {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  docKey: string | null;
  target: string | null;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface CmsOverview {
  schemaReady: boolean;
  backend: string;
  timezone: string;
  documents: CmsDocumentMeta[];
  schedules: CmsScheduleSummary[];
  drafts: number;
  recentAudit: CmsAuditEvent[];
  media: { count: number; totalBytes: number };
}

const base = '/api/v1/admin/cms';

function uploadHeaders(file: Blob, filename: string): HeadersInit {
  return { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(filename.slice(0, 80)) };
}

export const cmsApi = {
  async publicConfig(etag?: string): Promise<{ config: CmsPublicConfig | null; etag: string | null }> {
    const res = await fetch('/api/v1/cms/public', {
      credentials: 'include',
      headers: etag ? { 'If-None-Match': etag, Accept: 'application/json' } : { Accept: 'application/json' },
    });
    if (res.status === 304) return { config: null, etag: etag || null };
    if (!res.ok) throw new ApiError('تعذر تحميل إعدادات المحتوى', res.status);
    const body = (await res.json()) as { config: CmsPublicConfig };
    return { config: body.config, etag: res.headers.get('etag') };
  },
  me: () => cmsFetch<{ staffRole: string; permissions: string[]; schemaReady: boolean }>(`${base}/me`),
  overview: () => cmsFetch<CmsOverview>(`${base}/overview`),
  documents: () => cmsFetch<{ documents: CmsDocumentMeta[] }>(`${base}/documents`),
  document: <K extends CmsDocKey>(key: K) => cmsFetch<AdminDoc<K>>(`${base}/documents/${key}`),
  saveDraft: <K extends CmsDocKey>(key: K, draft: CmsDocMap[K], baseRevision: number) =>
    cmsFetch<{ meta: CmsDocumentMeta; draft: CmsDocMap[K]; warnings: CmsValidationIssue[] }>(`${base}/documents/${key}/draft`, {
      method: 'PUT',
      body: json({ draft, baseRevision }),
    }),
  discard: (key: CmsDocKey, baseRevision: number) =>
    cmsFetch<{ meta: CmsDocumentMeta }>(`${base}/documents/${key}/discard`, { method: 'POST', body: json({ baseRevision }) }),
  resetDefault: <K extends CmsDocKey>(key: K, baseRevision: number) =>
    cmsFetch<{ meta: CmsDocumentMeta; draft: CmsDocMap[K] }>(`${base}/documents/${key}/reset-default`, {
      method: 'POST',
      body: json({ baseRevision, confirm: true }),
    }),
  publish: (key: CmsDocKey, expectedDraftRevision: number, note: string) =>
    cmsFetch<{ meta: CmsDocumentMeta; version: number }>(`${base}/documents/${key}/publish`, {
      method: 'POST',
      body: json({ expectedDraftRevision, note, confirm: true }),
    }),
  unpublish: (key: CmsDocKey) =>
    cmsFetch<{ meta: CmsDocumentMeta; version: number }>(`${base}/documents/${key}/unpublish`, {
      method: 'POST',
      body: json({ confirm: true }),
    }),
  schedule: (key: CmsDocKey, runAt: string, expectedDraftRevision: number, note: string) =>
    cmsFetch<{ schedule: CmsScheduleSummary }>(`${base}/documents/${key}/schedule`, {
      method: 'POST',
      body: json({ runAt, expectedDraftRevision, note }),
    }),
  revisions: (key: CmsDocKey) => cmsFetch<{ revisions: CmsRevisionSummary[] }>(`${base}/documents/${key}/revisions`),
  allRevisions: () => cmsFetch<{ revisions: CmsRevisionSummary[] }>(`${base}/revisions?limit=150`),
  revision: (id: string) =>
    cmsFetch<{ revision: CmsRevisionSummary & { payload: unknown } }>(`${base}/revisions/${encodeURIComponent(id)}`),
  compare: (key: CmsDocKey, left: string, right: string) =>
    cmsFetch<{ changes: Array<{ path: string; before: string; after: string; kind: string }> }>(
      `${base}/documents/${key}/compare?left=${encodeURIComponent(left)}&right=${encodeURIComponent(right)}`
    ),
  restore: (id: string, mode: 'draft' | 'publish') =>
    cmsFetch<{ meta: CmsDocumentMeta; version: number | null }>(`${base}/revisions/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: json({ mode, confirm: true }),
    }),
  schedules: () => cmsFetch<{ schedules: CmsScheduleSummary[]; timezone: string }>(`${base}/schedules`),
  cancelSchedule: (id: string) =>
    cmsFetch<{ schedule: CmsScheduleSummary }>(`${base}/schedules/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' }),
  preview: (at?: string) =>
    cmsFetch<{ config: CmsPublicConfig }>(`${base}/preview${at ? `?at=${encodeURIComponent(at)}` : ''}`),
  media: (filter: { folder?: string; status?: string; q?: string; limit?: number; offset?: number } = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(filter)) if (v !== undefined && v !== '') qs.set(k, String(v));
    return cmsFetch<{
      total: number;
      items: AdminMedia[];
      stats: { count: number; totalBytes: number };
      limits: { maxFileBytes: number; maxItems: number; maxTotalBytes: number; variantWidths: number[] };
    }>(`${base}/media?${qs.toString()}`);
  },
  uploadMedia: (file: Blob, filename: string, meta: { folder: string; altAr?: string; altEn?: string; title?: string }) => {
    const qs = new URLSearchParams({ folder: meta.folder });
    if (meta.altAr) qs.set('altAr', meta.altAr);
    if (meta.altEn) qs.set('altEn', meta.altEn);
    if (meta.title) qs.set('title', meta.title);
    return cmsFetch<{ media: AdminMedia; duplicate: boolean }>(`${base}/media?${qs.toString()}`, {
      method: 'POST',
      headers: uploadHeaders(file, filename),
      body: file,
    });
  },
  uploadVariant: (id: string, file: Blob, width: number) =>
    cmsFetch<{ media: AdminMedia }>(`${base}/media/${id}/variants?width=${width}`, {
      method: 'POST',
      headers: uploadHeaders(file, `w${width}.webp`),
      body: file,
    }),
  replaceMedia: (id: string, file: Blob, filename: string) =>
    cmsFetch<{ media: AdminMedia }>(`${base}/media/${id}/replace`, { method: 'POST', headers: uploadHeaders(file, filename), body: file }),
  updateMedia: (id: string, patch: { altAr?: string; altEn?: string; title?: string; folder?: string }) =>
    cmsFetch<{ media: AdminMedia }>(`${base}/media/${id}`, { method: 'PATCH', body: json(patch) }),
  archiveMedia: (id: string) => cmsFetch<{ media: AdminMedia }>(`${base}/media/${id}/archive`, { method: 'POST', body: '{}' }),
  restoreMedia: (id: string) => cmsFetch<{ media: AdminMedia }>(`${base}/media/${id}/restore`, { method: 'POST', body: '{}' }),
  deleteMedia: (id: string) => cmsFetch<{ ok: true }>(`${base}/media/${id}`, { method: 'DELETE' }),
  mediaUsage: (id: string) => cmsFetch<{ usage: AdminMedia['usage'] }>(`${base}/media/${id}/usage`),
  audit: (limit = 50, offset = 0) => cmsFetch<{ items: CmsAuditEvent[]; total: number }>(`${base}/audit?limit=${limit}&offset=${offset}`),
};

/** Downscaled WebP renditions generated in the admin browser (no paid image services). */
export async function generateWebpVariants(file: Blob, widths: number[]): Promise<Array<{ width: number; blob: Blob }>> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return [];
  const bitmap = await createImageBitmap(file);
  const out: Array<{ width: number; blob: Blob }> = [];
  try {
    for (const width of widths) {
      if (width >= bitmap.width) continue;
      const height = Math.round((bitmap.height * width) / bitmap.width);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
      if (blob && blob.type === 'image/webp') out.push({ width, blob });
    }
  } finally {
    bitmap.close?.();
  }
  return out;
}

/** Uploads an image, then its responsive WebP variants; returns the final library record. */
export async function uploadWithVariants(
  file: File,
  meta: { folder: string; altAr?: string; altEn?: string; title?: string }
): Promise<{ media: AdminMedia; duplicate: boolean }> {
  const res = await cmsApi.uploadMedia(file, file.name, meta);
  if (res.duplicate) return res;
  let media = res.media;
  try {
    const variants = await generateWebpVariants(file, [480, 768, 1280, 1920]);
    for (const v of variants) {
      media = (await cmsApi.uploadVariant(media.id, v.blob, v.width)).media;
    }
  } catch {
    // Variants are an optimisation; the original remains valid on its own.
  }
  return { media, duplicate: false };
}
