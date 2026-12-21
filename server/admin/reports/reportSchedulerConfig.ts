export const ADMIN_REPORT_SCHEDULER_TZ = 'Asia/Riyadh';

export interface ReportSchedulerConfig {
  /** Background worker tick — off unless ADMIN_REPORT_SCHEDULER_ENABLED=true */
  workerEnabled: boolean;
  tickMs: number;
  maxConcurrentExecutions: number;
  timezone: string;
}

export function loadReportSchedulerConfig(env: NodeJS.ProcessEnv = process.env): ReportSchedulerConfig {
  return {
    workerEnabled: env.ADMIN_REPORT_SCHEDULER_ENABLED === 'true',
    tickMs: Math.max(5_000, Number(env.ADMIN_REPORT_SCHEDULER_TICK_MS || 60_000) || 60_000),
    maxConcurrentExecutions: Math.max(1, Math.min(5, Number(env.ADMIN_REPORT_SCHEDULER_MAX_CONCURRENT || 2) || 2)),
    timezone: ADMIN_REPORT_SCHEDULER_TZ,
  };
}