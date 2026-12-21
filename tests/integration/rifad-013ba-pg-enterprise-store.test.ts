import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { applyMigrationsSql, createDb, createPgPool } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

loadEnvForEntryPoint();
const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('PgAdminEnterpriseStore persists staff and audit', { skip: !pgCfg, timeout: 120_000 }, async () => {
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
  const userId = `usr_pg_ent_${Date.now()}`;
  await store.upsertStaff({
    userId,
    staffRole: 'security_audit',
    status: 'active',
    ownerProtected: false,
    mustChangePassword: false,
    mfaEnabled: false,
    updatedAt: new Date().toISOString(),
  });
  const row = await store.getStaff(userId);
  assert.equal(row?.staffRole, 'security_audit');
  await store.appendAudit({
    actorUserId: userId,
    eventType: 'test.pg_store',
    payload: { ok: true },
  });
  const audit = await store.listAudit(5);
  assert.ok(audit.some((e) => e.eventType === 'test.pg_store'));
  await pool.end();
});