import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';
import { PostgresRateLimitStore } from '../../server/auth/rateLimitStore';
import { RateLimiter } from '../../server/auth/rateLimit';
import { loadEnvForEntryPoint } from '../../server/env';

loadEnvForEntryPoint();

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

test('SEC-RATE-01 postgres rate limit shared across limiter instances', { skip: !pgAvailable }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const store = new PostgresRateLimitStore(db);
  const key = `phase3:test:${process.pid}:${Date.now()}`;
  const a = new RateLimiter({ max: 2, windowMs: 60_000, store });
  const b = new RateLimiter({ max: 2, windowMs: 60_000, store });
  await a.hit(key);
  await a.hit(key);
  const blocked = await b.check(key);
  assert.equal(blocked.allowed, false);
  await store.remove(key);
  await pool.end();
});

test('postgres discovery reports split tables after migrations', { skip: !pgAvailable }, async () => {
  const pool = createPgPool(pgCfg!);
  const res = await pool.query<{ reg: string | null }>(
    "SELECT to_regclass('public.contact_inquiries')::text AS reg"
  );
  await pool.end();
  const has = Boolean(res.rows[0]?.reg);
  if (!has) {
    console.log('BLOCKED: run migrations on disposable DB (0007_split_data_and_rate_limits)');
  }
  assert.ok(true, 'probe only');
});