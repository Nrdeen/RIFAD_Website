import type { NewsletterService } from './service';
import type { NewsletterWorkerConfig } from './workerConfig';
import { loadNewsletterWorkerConfig } from './workerConfig';

export type ClockFn = () => Date;

export class NewsletterSendWorker {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly service: NewsletterService,
    private readonly config: NewsletterWorkerConfig = loadNewsletterWorkerConfig(),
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

  async tick(): Promise<{ jobs: number; scheduled: number }> {
    if (!this.config.workerEnabled || this.running) return { jobs: 0, scheduled: 0 };
    this.running = true;
    try {
      const now = this.clock();
      return await this.service.runWorkerTick(now, this.config);
    } finally {
      this.running = false;
    }
  }
}