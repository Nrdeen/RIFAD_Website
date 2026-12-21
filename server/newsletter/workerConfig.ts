export interface NewsletterWorkerConfig {
  workerEnabled: boolean;
  tickMs: number;
  batchSize: number;
  maxAttempts: number;
  staleClaimMs: number;
  sendRatePerTick: number;
}

export function loadNewsletterWorkerConfig(env: NodeJS.ProcessEnv = process.env): NewsletterWorkerConfig {
  return {
    workerEnabled: env.NEWSLETTER_SEND_WORKER_ENABLED === 'true',
    tickMs: Math.max(500, Number(env.NEWSLETTER_SEND_WORKER_TICK_MS) || 3_000),
    batchSize: Math.min(200, Math.max(1, Number(env.NEWSLETTER_SEND_WORKER_BATCH_SIZE) || 25)),
    maxAttempts: Math.min(10, Math.max(1, Number(env.NEWSLETTER_SEND_WORKER_MAX_ATTEMPTS) || 5)),
    staleClaimMs: Math.max(30_000, Number(env.NEWSLETTER_SEND_WORKER_STALE_MS) || 120_000),
    sendRatePerTick: Math.min(100, Math.max(1, Number(env.NEWSLETTER_SEND_RATE_PER_TICK) || 25)),
  };
}