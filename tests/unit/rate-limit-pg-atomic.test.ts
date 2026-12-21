import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AiUsageLimiter } from '../../server/ai/usageLimiter';
import { PostgresRateLimitStore } from '../../server/auth/rateLimitStore';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';

loadEnvForEntryPoint();
const pgCfg = resolvePostgresConfigFromEnv(process.env, false);

test('SEC-AI-01 atomic daily quota blocks third guest consume on Postgres', { skip: !pgCfg }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const store = new PostgresRateLimitStore(db);
  const guestId = `atomic-guest-${process.pid}-${Date.now()}`;
  const dayKey = new Date().toISOString().slice(0, 10);
  const scoped = `guest:${guestId}`;
  await store.remove(`ai:day:${scoped}:${dayKey}`);
  const limiter = new AiUsageLimiter({
    rateLimitPerMinute: 100,
    dailyUserQuota: 50,
    dailyIpQuota: 2,
    store,
  });
  assert.equal((await limiter.consume(guestId, false)).allowed, true);
  assert.equal((await limiter.consume(guestId, false)).allowed, true);
  const r3 = await limiter.consume(guestId, false);
  assert.equal(r3.allowed, false);
  assert.equal(r3.reason, 'daily_quota_exceeded');
  await store.remove(`ai:day:${scoped}:${dayKey}`);
  await pool.end();
});

test('concurrent guest consumes respect shared Postgres daily cap', { skip: !pgCfg }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const store = new PostgresRateLimitStore(db);
  const guestId = `atomic-conc-${process.pid}-${Date.now()}`;
  const dayKey = new Date().toISOString().slice(0, 10);
  const scoped = `guest:${guestId}`;
  await store.remove(`ai:day:${scoped}:${dayKey}`);
  const mk = () =>
    new AiUsageLimiter({
      rateLimitPerMinute: 200,
      dailyUserQuota: 50,
      dailyIpQuota: 3,
      store,
    });
  const results = await Promise.all([
    mk().consume(guestId, false),
    mk().consume(guestId, false),
    mk().consume(guestId, false),
    mk().consume(guestId, false),
    mk().consume(guestId, false),
  ]);
  const allowed = results.filter((r) => r.allowed).length;
  assert.equal(allowed, 3);
  await store.remove(`ai:day:${scoped}:${dayKey}`);
  await pool.end();
});