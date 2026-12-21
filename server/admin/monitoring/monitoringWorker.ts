import type { MonitoringEvaluatorConfig } from './monitoringConfig';
import { loadMonitoringEvaluatorConfig } from './monitoringConfig';
import type { AdminMonitoringService } from './monitoringService';

export class AdminMonitoringWorker {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly service: AdminMonitoringService,
    private readonly systemAdminUserId: string,
    private readonly config: MonitoringEvaluatorConfig = loadMonitoringEvaluatorConfig()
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

  async tick() {
    if (!this.config.workerEnabled) return { raised: 0 };
    await this.service.ready();
    const result = await this.service.runEvaluation(this.systemAdminUserId);
    await this.service.flush();
    return result;
  }
}