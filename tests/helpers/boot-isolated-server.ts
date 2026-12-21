import { startIsolatedMirbah } from './isolatedMirbahHarness';

const portFromEnv = process.env.PORT?.trim();
const isolated = await startIsolatedMirbah({
  serveFrontend: process.env.SERVE_FRONTEND === 'true',
  seedSynthetic: true,
  env: portFromEnv ? { PORT: portFromEnv } : undefined,
});

process.stdout.write(`isolated_mirbah_ready ${isolated.baseUrl}\n`);

const shutdown = async () => {
  await isolated.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);