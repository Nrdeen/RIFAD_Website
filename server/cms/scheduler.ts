import crypto from 'node:crypto';
import os from 'node:os';
import type { CmsService } from './service';

/**
 * Server-side publication scheduler. State lives in the CMS store (pending → running → published),
 * so schedules survive restarts and never depend on an open browser. Each tick claims due rows
 * atomically; a publish commits together with the schedule completion, so each runs exactly once.
 */
export class CmsScheduleWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  readonly workerId: string;

  constructor(
    private readonly service: CmsService,
    private readonly intervalMs: number
  ) {
    this.workerId = `cms-${os.hostname().slice(0, 20)}-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
    this.timer.unref();
    const first = setTimeout(() => void this.tick(), 50);
    first.unref();
  }

  async tick(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      return await this.service.runDueSchedules(this.workerId);
    } catch (err) {
      console.error('[cms] scheduler tick failed:', err instanceof Error ? err.message : err);
      return 0;
    } finally {
      this.running = false;
    }
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export function resolveSchedulerIntervalMs(env: Record<string, string | undefined>): number {
  const raw = Number(env.CMS_SCHEDULER_INTERVAL_MS);
  if (Number.isFinite(raw) && raw >= 200 && raw <= 300_000) return Math.round(raw);
  return 15_000;
}
