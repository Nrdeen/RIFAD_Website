/**
 * Windows-safe production entry. Sets NODE_ENV before the server module loads.
 * `NODE_ENV=production command` is not valid in cmd.exe, so npm start must not use it.
 */
process.env.NODE_ENV = 'production';

const { loadEnvForEntryPoint } = await import('../server/env');
const { redactStartupMessage } = await import('../server/startupError');
const { startServer } = await import('../server');

loadEnvForEntryPoint();

startServer()
  .then((srv) => {
    let closing = false;
    const shutdown = (signal: string) => {
      if (closing) return;
      closing = true;
      console.log(`Received ${signal}, shutting down.`);
      srv.close().finally(() => process.exit(0));
    };
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  })
  .catch((err: unknown) => {
    console.error(`Failed to start server: ${redactStartupMessage(err)}`);
    process.exit(1);
  });
