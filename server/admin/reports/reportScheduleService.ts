import type { AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import type { AdminReportFormat, AdminReportTypeId } from './reportTypes';
import { AdminReportService, AdminReportServiceError } from './reportService';
import { computeNextRunAt } from './reportScheduleRecurrence';
import { AdminReportScheduleNotificationStore } from './reportScheduleNotifications';
import { previewReportScheduleIntent } from './reportScheduleIntent';
import {
  AdminReportScheduleStore,
  AdminReportSchedulePersistenceError,
} from './reportScheduleStore';
import type {
  AdminReportRecurrenceSpec,
  AdminReportScheduleDetail,
  AdminReportScheduleSummary,
  StoredReportSchedule,
} from './reportScheduleTypes';
import { defaultPeriodForRecurrence } from './reportScheduleTypes';

export { AdminReportSchedulePersistenceError };

export class AdminReportScheduleService {
  private readonly store: AdminReportScheduleStore;
  private readonly notifications: AdminReportScheduleNotificationStore;

  constructor(
    private readonly reportService: AdminReportService,
    dataDir: string,
    opts?: ConstructorParameters<typeof AdminReportScheduleStore>[1]
  ) {
    this.store = new AdminReportScheduleStore(dataDir, opts);
    this.notifications = new AdminReportScheduleNotificationStore(dataDir);
  }

  get storeRef() {
    return this.store;
  }

  async ready(): Promise<void> {
    await this.reportService.ready();
    await this.store.ready;
    await this.notifications.ready;
  }

  async flush(): Promise<void> {
    await this.store.flush();
    await this.reportService.flush();
  }

  private ownerKey(adminUserId: string) {
    return `admin-report:${adminUserId}`;
  }

  previewIntent(body: Record<string, unknown>) {
    return previewReportScheduleIntent(body);
  }

  list(adminUserId: string): AdminReportScheduleSummary[] {
    return this.store.listSchedules(this.ownerKey(adminUserId)).map((s) => this.toSummary(s));
  }

  get(adminUserId: string, id: string): AdminReportScheduleDetail | null {
    const s = this.store.getSchedule(this.ownerKey(adminUserId), id);
    return s ? this.toDetail(s) : null;
  }

  listExecutions(adminUserId: string, scheduleId?: string) {
    return this.store.listExecutions(this.ownerKey(adminUserId), scheduleId);
  }

  listNotifications(adminUserId: string) {
    return this.notifications.list(this.ownerKey(adminUserId));
  }

  markNotificationRead(adminUserId: string, id: string) {
    return this.notifications.markRead(this.ownerKey(adminUserId), id);
  }

  previewNextRun(recurrence: AdminReportRecurrenceSpec, after?: Date) {
    const next = computeNextRunAt(recurrence, after || new Date());
    return { nextRunAtIso: next ? next.toISOString() : null };
  }

  async create(input: {
    adminUserId: string;
    nameAr: string;
    nameEn: string;
    reportType: AdminReportTypeId;
    format: AdminReportFormat;
    locale: 'ar' | 'en';
    recurrence: AdminReportRecurrenceSpec;
    period?: Partial<AdminPeriodRequest>;
    includeExecutiveBrief?: boolean;
    confirmed: boolean;
  }): Promise<AdminReportScheduleDetail> {
    if (!input.confirmed) {
      throw new AdminReportServiceError(400, 'يتطلب تأكيد الجدولة.', 'schedule_confirmation_required');
    }
    const now = new Date();
    const period: AdminPeriodRequest = {
      preset: input.period?.preset || defaultPeriodForRecurrence(input.recurrence.kind),
      compareMode: input.period?.compareMode || 'none',
      rangeStart: input.period?.rangeStart,
      rangeEnd: input.period?.rangeEnd,
    };
    const next = computeNextRunAt(input.recurrence, now);
    const id = AdminReportScheduleStore.newId('sch');
    const ownerKey = this.ownerKey(input.adminUserId);
    const iso = now.toISOString();
    const rec: StoredReportSchedule = {
      id,
      ownerKey,
      adminUserId: input.adminUserId,
      nameAr: input.nameAr,
      nameEn: input.nameEn,
      reportType: input.reportType,
      format: input.format,
      locale: input.locale,
      period,
      recurrence: input.recurrence,
      status: 'active',
      nextRunAtIso: next ? next.toISOString() : null,
      lastRunAtIso: null,
      includeExecutiveBrief: input.includeExecutiveBrief ?? input.reportType === 'executive',
      confirmedAt: iso,
      createdAt: iso,
      updatedAt: iso,
    };
    this.store.saveSchedule(rec);
    return this.toDetail(rec);
  }

  update(
    adminUserId: string,
    id: string,
    patch: Partial<{
      nameAr: string;
      nameEn: string;
      status: 'active' | 'paused';
      recurrence: AdminReportRecurrenceSpec;
      period: AdminPeriodRequest;
      confirmed: boolean;
    }>
  ): AdminReportScheduleDetail {
    if (patch.confirmed === false) {
      throw new AdminReportServiceError(400, 'يتطلب تأكيد التعديل.', 'schedule_confirmation_required');
    }
    const rec = this.store.getSchedule(this.ownerKey(adminUserId), id);
    if (!rec) throw new AdminReportServiceError(404, 'الجدول غير موجود.', 'schedule_not_found');
    if (patch.nameAr) rec.nameAr = patch.nameAr;
    if (patch.nameEn) rec.nameEn = patch.nameEn;
    if (patch.status) rec.status = patch.status;
    if (patch.period) rec.period = patch.period;
    if (patch.recurrence) {
      rec.recurrence = patch.recurrence;
      const next = computeNextRunAt(rec.recurrence, new Date());
      rec.nextRunAtIso = next ? next.toISOString() : null;
    }
    rec.updatedAt = new Date().toISOString();
    this.store.saveSchedule(rec);
    return this.toDetail(rec);
  }

  delete(adminUserId: string, id: string, confirmed: boolean): boolean {
    if (!confirmed) {
      throw new AdminReportServiceError(400, 'يتطلب تأكيد الحذف.', 'schedule_confirmation_required');
    }
    const rec = this.store.getSchedule(this.ownerKey(adminUserId), id);
    if (!rec) return false;
    rec.status = 'deleted';
    rec.nextRunAtIso = null;
    rec.updatedAt = new Date().toISOString();
    this.store.saveSchedule(rec);
    return true;
  }

  async runNow(adminUserId: string, scheduleId: string, confirmed: boolean) {
    if (!confirmed) {
      throw new AdminReportServiceError(400, 'يتطلب تأكيد التشغيل الفوري.', 'schedule_confirmation_required');
    }
    const schedule = this.store.getSchedule(this.ownerKey(adminUserId), scheduleId);
    if (!schedule) throw new AdminReportServiceError(404, 'الجدول غير موجود.', 'schedule_not_found');
    return this.executeSchedule(schedule, new Date().toISOString(), 'manual');
  }

  async executeSchedule(
    schedule: StoredReportSchedule,
    nowIso: string,
    source: 'manual' | 'worker'
  ) {
    const execution = this.store.claimDueExecution(schedule, nowIso);
    if (!execution) {
      return { skipped: true as const, reason: 'already_claimed' };
    }
    execution.status = 'running';
    execution.updatedAt = nowIso;
    this.store.saveExecution(execution);
    try {
      const job = await this.reportService.createJob({
        adminUserId: schedule.adminUserId,
        reportType: schedule.reportType,
        format: schedule.format,
        locale: schedule.locale,
        period: schedule.period,
        confirmed: true,
        triggeredByScheduleId: schedule.id,
        idempotencyKey: `sched-run:${execution.id}`,
        includeNarrative: schedule.includeExecutiveBrief,
      });
      execution.status = 'succeeded';
      execution.jobId = job.id;
      execution.updatedAt = new Date().toISOString();
      this.store.saveExecution(execution);
      schedule.lastRunAtIso = nowIso;
      const next = computeNextRunAt(schedule.recurrence, new Date(nowIso));
      schedule.nextRunAtIso =
        schedule.recurrence.kind === 'one_time' ? null : next ? next.toISOString() : null;
      if (schedule.recurrence.kind === 'one_time') schedule.status = 'paused';
      schedule.updatedAt = new Date().toISOString();
      this.store.saveSchedule(schedule);
      const dedupeKey = `sched:${schedule.id}:${execution.id}`;
      this.notifications.push({
        ownerKey: schedule.ownerKey,
        scheduleId: schedule.id,
        executionId: execution.id,
        jobId: job.id,
        titleAr: `التقرير المجدول جاهز: ${schedule.nameAr}`,
        titleEn: `Scheduled report ready: ${schedule.nameEn}`,
        href: `/api/v1/admin/reports/jobs/${job.id}`,
        dedupeKey,
      });
      return { skipped: false as const, job, execution, source };
    } catch (err) {
      execution.status = 'failed';
      execution.error = err instanceof Error ? err.message : 'run_failed';
      execution.updatedAt = new Date().toISOString();
      this.store.saveExecution(execution);
      throw err;
    }
  }

  private toSummary(s: StoredReportSchedule): AdminReportScheduleSummary {
    return {
      id: s.id,
      nameAr: s.nameAr,
      nameEn: s.nameEn,
      reportType: s.reportType,
      format: s.format,
      locale: s.locale,
      status: s.status,
      recurrence: s.recurrence,
      nextRunAtIso: s.nextRunAtIso,
      lastRunAtIso: s.lastRunAtIso,
    };
  }

  private toDetail(s: StoredReportSchedule): AdminReportScheduleDetail {
    return {
      ...this.toSummary(s),
      period: {
        preset: s.period.preset,
        compareMode: s.period.compareMode || 'none',
        rangeStart: s.period.rangeStart,
        rangeEnd: s.period.rangeEnd,
      },
      includeExecutiveBrief: s.includeExecutiveBrief,
    };
  }
}