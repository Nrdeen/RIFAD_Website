import path from 'node:path';
import type { MarketplaceRepository } from '../../repositories/types';
import type { AppDatabase } from '../../db/client';
import { resolveAdminPeriod, type AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import { buildAdminReportSnapshot } from './reportSnapshotBuilder';
import { generateReportArtifact } from './reportGenerators';
import {
  AdminReportArtifactStore,
} from './reportArtifactStore';
import {
  AdminReportJobStore,
  AdminReportJobPersistenceError,
  type AdminReportJobPersistence,
  type StoredReportJob,
} from './reportJobStore';
import { previewReportIntent } from './reportIntent';
import { loadReportSchedulerConfig } from './reportSchedulerConfig';
import {
  ADMIN_REPORT_TYPES,
  type AdminReportCapabilities,
  type AdminReportFormat,
  type AdminReportIntentPreview,
  type AdminReportJobDetail,
  type AdminReportJobSummary,
  type AdminReportSnapshot,
  type AdminReportTypeId,
  type CustomReportSectionId,
} from './reportTypes';

export class AdminReportServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'AdminReportServiceError';
  }
}

export { AdminReportJobPersistenceError };

const JOB_TTL_MS = 7 * 24 * 60 * 60_000;

export class AdminReportService {
  private readonly jobStore: AdminReportJobStore;
  private readonly artifacts: AdminReportArtifactStore;
  private readonly createCounts = new Map<string, { windowStart: number; count: number }>();
  private readonly maxCreatesPerHour = 20;

  constructor(
    private readonly repo: MarketplaceRepository,
    dataDir: string,
    opts?: { db?: AppDatabase; persistence?: AdminReportJobPersistence }
  ) {
    const persistence = opts?.persistence || 'json';
    this.jobStore = new AdminReportJobStore(dataDir, { db: opts?.db, persistence });
    this.artifacts = new AdminReportArtifactStore(path.join(dataDir, 'admin-report-artifacts'));
  }

  async ready(): Promise<void> {
    await this.jobStore.ready;
    this.artifacts.ensureRoot();
  }

  async flush(): Promise<void> {
    await this.jobStore.flush();
  }

  private ownerKey(adminUserId: string) {
    return `admin-report:${adminUserId}`;
  }

  private assertRateLimit(ownerKey: string) {
    const now = Date.now();
    const row = this.createCounts.get(ownerKey);
    if (!row || now - row.windowStart > 60 * 60_000) {
      this.createCounts.set(ownerKey, { windowStart: now, count: 1 });
      return;
    }
    row.count += 1;
    if (row.count > this.maxCreatesPerHour) {
      throw new AdminReportServiceError(429, 'تم تجاوز حد إنشاء التقارير.', 'report_rate_limited');
    }
  }

  getCapabilities(): AdminReportCapabilities {
    const formats: AdminReportFormat[] = ['pdf', 'xlsx', 'csv'];
    const labels: Record<AdminReportTypeId, { titleAr: string; titleEn: string }> = {
      executive: { titleAr: 'تنفيذي', titleEn: 'Executive' },
      financial: { titleAr: 'مالي', titleEn: 'Financial' },
      user: { titleAr: 'مستخدمون', titleEn: 'Users' },
      breeder: { titleAr: 'مربون', titleEn: 'Breeders' },
      marketplace: { titleAr: 'السوق', titleEn: 'Marketplace' },
      moderation: { titleAr: 'مراجعة', titleEn: 'Moderation' },
      security_ops: { titleAr: 'أمن/عمليات', titleEn: 'Security/Ops' },
      support: { titleAr: 'دعم', titleEn: 'Support' },
      ai_ops: { titleAr: 'ذكاء اصطناعي', titleEn: 'AI Ops' },
      custom: { titleAr: 'مخصص', titleEn: 'Custom' },
    };
    const schedCfg = loadReportSchedulerConfig();
    return {
      schemaVersion: '2.2',
      schedulingEnabled: true,
      schedulerWorkerEnabled: schedCfg.workerEnabled,
      maxActiveJobs: 30,
      formats,
      reportTypes: ADMIN_REPORT_TYPES.map((id) => ({
        id,
        titleAr: labels[id].titleAr,
        titleEn: labels[id].titleEn,
        formats,
      })),
    };
  }

  previewIntent(body: Record<string, unknown>): AdminReportIntentPreview {
    return previewReportIntent(body);
  }

  listJobs(adminUserId: string): AdminReportJobSummary[] {
    return this.jobStore.list(this.ownerKey(adminUserId)).map((j) => this.toSummary(j));
  }

  getJob(adminUserId: string, id: string): AdminReportJobDetail | null {
    const job = this.jobStore.get(this.ownerKey(adminUserId), id);
    if (!job) return null;
    return this.toDetail(job);
  }

  previewSnapshot(adminUserId: string, id: string): AdminReportSnapshot | null {
    const job = this.jobStore.get(this.ownerKey(adminUserId), id);
    return job?.snapshot || null;
  }

  private toSummary(j: StoredReportJob): AdminReportJobSummary {
    return {
      id: j.id,
      reportType: j.reportType,
      format: j.format,
      status: j.status,
      locale: j.locale,
      titleAr: j.titleAr,
      titleEn: j.titleEn,
      createdAt: j.createdAt,
      updatedAt: j.updatedAt,
      expiresAt: j.expiresAt,
      error: j.error,
    };
  }

  private jobPeriodRequest(j: StoredReportJob): AdminPeriodRequest {
    const resolved = resolveAdminPeriod(j.period);
    return {
      preset: j.period.preset ?? resolved.preset,
      compareMode: j.period.compareMode ?? 'none',
      rangeStart: j.period.rangeStart,
      rangeEnd: j.period.rangeEnd,
    };
  }

  private toDetail(j: StoredReportJob): AdminReportJobDetail {
    return {
      ...this.toSummary(j),
      period: this.jobPeriodRequest(j),
      snapshotChecksum: j.snapshot?.reconciliation.checksum,
      formatsAvailable: j.status === 'ready' && j.artifactFileName ? [j.format] : [],
    };
  }

  async createJob(input: {
    adminUserId: string;
    reportType: AdminReportTypeId;
    format: AdminReportFormat;
    locale: 'ar' | 'en';
    period: Partial<AdminPeriodRequest> | AdminPeriodRequest;
    confirmed: boolean;
    customSectionIds?: CustomReportSectionId[];
    idempotencyKey?: string;
    includeNarrative?: boolean;
    /** Scheduler runs after schedule-level confirmation — no per-run UI confirm. */
    triggeredByScheduleId?: string;
  }): Promise<AdminReportJobDetail> {
    if (!input.confirmed && !input.triggeredByScheduleId) {
      throw new AdminReportServiceError(
        400,
        'يتطلب تأكيد الإدارة قبل توليد الملف.',
        'confirmation_required'
      );
    }
    const ownerKey = this.ownerKey(input.adminUserId);
    this.assertRateLimit(ownerKey);
    const idempotencyKey = input.idempotencyKey;
    if (idempotencyKey) {
      const existing = this.jobStore.findByIdempotency(ownerKey, idempotencyKey);
      if (existing) return this.toDetail(existing);
    }

    const id = AdminReportJobStore.newJobId();
    const labels = this.getCapabilities().reportTypes.find((t) => t.id === input.reportType);
    let job = this.jobStore.create({
      id,
      ownerKey,
      reportType: input.reportType,
      format: input.format,
      locale: input.locale,
      period: input.period,
      status: 'requested',
      titleAr: labels?.titleAr || 'تقرير',
      titleEn: labels?.titleEn || 'Report',
      idempotencyKey,
      expiresAt: new Date(Date.now() + JOB_TTL_MS).toISOString(),
    });

    job.status = 'queued';
    job = this.jobStore.update(job);
    job.status = 'generating';
    job = this.jobStore.update(job);

    try {
      const snapshot = await buildAdminReportSnapshot({
        repo: this.repo,
        reportType: input.reportType,
        period: input.period,
        locale: input.locale,
        customSectionIds: input.customSectionIds,
        includeNarrative: input.includeNarrative ?? Boolean(input.triggeredByScheduleId),
      });
      const artifactPath = this.artifacts.artifactPath(id, input.format);
      await generateReportArtifact(snapshot, input.format, artifactPath);
      job.snapshot = snapshot;
      job.artifactFileName = path.basename(artifactPath);
      job.status = 'ready';
      job = this.jobStore.update(job);
    } catch (err) {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : 'generation_failed';
      job = this.jobStore.update(job);
      throw new AdminReportServiceError(500, 'فشل توليد التقرير.', 'report_generation_failed');
    }

    return this.toDetail(job);
  }

  openDownload(adminUserId: string, id: string, format: AdminReportFormat) {
    const job = this.jobStore.get(this.ownerKey(adminUserId), id);
    if (!job || job.status !== 'ready') return null;
    if (job.format !== format) return null;
    return this.artifacts.readStream(id, format);
  }

  deleteJob(adminUserId: string, id: string): boolean {
    const job = this.jobStore.get(this.ownerKey(adminUserId), id);
    if (!job) return false;
    job.status = 'deleted';
    this.jobStore.update(job);
    this.artifacts.deleteJobArtifacts(id);
    return true;
  }
}