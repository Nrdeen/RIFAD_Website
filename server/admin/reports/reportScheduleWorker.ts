import type { ReportSchedulerConfig } from './reportSchedulerConfig';
import { loadReportSchedulerConfig } from './reportSchedulerConfig';
import type { AdminReportScheduleService } from './reportScheduleService';

export type ClockFn = () => Date;

export class AdminReportScheduleWorker {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly scheduleService: AdminReportScheduleService,
    private readonly config: ReportSchedulerConfig = loadReportSchedulerConfig(),
    private readonly clock: ClockFn = () => new Date()
  ) {}

  start() {
    if (!this.config.workerEnabled || this.timer) return;
    this.timer = setInterval(() => {
      void this.tick().catch(() => undefined);
    }, this.config.tickMs);
    void this.tick().catch(() => undefined);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<{ processed: number }> {
    if (!this.config.workerEnabled || this.running) return { processed: 0 };
    this.running = true;
    try {
      await this.scheduleService.ready();
      const nowIso = this.clock().toISOString();
      const due = this.scheduleService.storeRef.listDueSchedules(nowIso);
      let processed = 0;
      for (const schedule of due.slice(0, this.config.maxConcurrentExecutions)) {
        await this.scheduleService.executeSchedule(schedule, nowIso, 'worker');
        processed += 1;
      }
      await this.scheduleService.flush();
      return { processed };
    } finally {
      this.running = false;
    }
  }
}