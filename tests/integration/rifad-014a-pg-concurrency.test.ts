import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { applyMigrationsSql, createDb, createPgPool } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';

loadEnvForEntryPoint();
const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('014A PG concurrent staff upserts', { skip: !pgCfg, timeout: 120_000 }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const sql = fs.readFileSync(path.join(ROOT, 'drizzle/0016_admin_enterprise_security.sql'), 'utf8');
  await applyMigrationsSql(db, [sql]);
  const store = createAdminEnterpriseStore({
    dataDir: '/tmp/unused',
    db,
    storageBackend: 'postgres',
    isProd: false,
  });
  const base = `usr_conc_${Date.now()}`;
  await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      store.upsertStaff({
        userId: `${base}_${i}`,
        staffRole: 'read_only_analyst',
        status: 'active',
        ownerProtected: false,
        mustChangePassword: false,
        mfaEnabled: false,
        updatedAt: new Date().toISOString(),
      })
    )
  );
  const count = await store.countByRole('read_only_analyst');
  assert.ok(count >= 20);
  await pool.end();
});