export interface MonitoringEvaluatorConfig {
  workerEnabled: boolean;
  tickMs: number;
  defaultCooldownMs: number;
}

export function loadMonitoringEvaluatorConfig(env: NodeJS.ProcessEnv = process.env): MonitoringEvaluatorConfig {
  return {
    workerEnabled: env.ADMIN_MONITORING_EVALUATOR_ENABLED === 'true',
    tickMs: Math.max(10_000, Number(env.ADMIN_MONITORING_TICK_MS || 120_000) || 120_000),
    defaultCooldownMs: Number(env.ADMIN_MONITORING_COOLDOWN_MS || 3600_000) || 3600_000,
  };
}