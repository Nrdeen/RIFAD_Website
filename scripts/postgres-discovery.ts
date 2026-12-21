/**
 * PostgreSQL discovery without printing credentials.
 * Usage: npx tsx scripts/postgres-discovery.ts
 */
import { resolvePostgresConfigFromEnv, loadConfig } from '../server/config';
import { createPgPool, createDb } from '../server/db/client';
import { probePostgresPool } from '../server/auth/rateLimitStore';
import { loadEnvForEntryPoint } from '../server/env';

loadEnvForEntryPoint();

const isProd = process.env.NODE_ENV === 'production';
const cfg = resolvePostgresConfigFromEnv(process.env, isProd);
if (!cfg) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        reason: 'no_postgres_config',
        hint: 'Set DATABASE_URL or PGHOST/PGDATABASE/PGUSER for discovery.',
      },
      null,
      2
    )
  );
  process.exit(0);
}

const host = cfg.host || '(connection-string)';
const database = cfg.database || '(connection-string)';
const user = cfg.user || '(connection-string)';
const port = cfg.port;

const pool = createPgPool(cfg);
try {
  const probe = await probePostgresPool(pool);
  const appConfig = (() => {
    try {
      return loadConfig({ ...process.env, NODE_ENV: 'development' });
    } catch {
      return null;
    }
  })();
  console.log(
    JSON.stringify(
      {
        ok: probe.ok,
        endpoint: { host, port, database, user },
        hasListingsTable: probe.hasListingsTable,
        hasSplitTables: probe.hasSplitTables,
        errorCode: probe.errorCode || null,
        storageBackendDefault: appConfig?.storageBackend || null,
        rateLimitBackendDefault: appConfig?.rateLimitBackend || null,
      },
      null,
      2
    )
  );
  process.exit(probe.ok ? 0 : 1);
} finally {
  await pool.end().catch(() => {});
}