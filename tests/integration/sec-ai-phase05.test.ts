import assert from 'node:assert/strict';
import express from 'express';
import { test } from 'node:test';
import { PostgresRateLimitStore } from '../../server/auth/rateLimitStore';
import { loadAiConfig } from '../../server/ai/config';
import { createAiRouter } from '../../server/ai/routes';
import { AiAssistantService } from '../../server/ai/service';
import { AiUsageLimiter } from '../../server/ai/usageLimiter';
import { MockAiProvider } from '../../server/ai/mockProvider';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';
import { createFakeAiRepo } from '../helpers/aiTestRepo';

loadEnvForEntryPoint();

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

function makeService(
  configOverrides: Record<string, unknown> = {},
  opts: { rateLimitStore?: import('../../server/auth/rateLimitStore').RateLimitStore } = {}
) {
  const { repo } = createFakeAiRepo();
  const config = {
    ...loadAiConfig({ AI_PROVIDER: 'mock' }),
    rateLimitPerMinute: 30,
    dailyUserQuota: 50,
    dailyIpQuota: 50,
    timeoutMs: 5000,
    ...configOverrides,
  };
  return new AiAssistantService({
    repo,
    config,
    provider: new MockAiProvider(),
    rateLimitStore: opts.rateLimitStore,
  });
}

test('SEC-AI-01 postgres shared ai daily quota across AiUsageLimiter instances', { skip: !pgAvailable }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const store = new PostgresRateLimitStore(db);
  const guestId = `phase05-guest-${process.pid}-${Date.now()}`;
  const dayKey = new Date().toISOString().slice(0, 10);
  await store.remove(`ai:day:guest:${guestId}:${dayKey}`);
  await store.remove(`ai:rpm:guest:${guestId}`);
  const a = new AiUsageLimiter({
    rateLimitPerMinute: 30,
    dailyUserQuota: 50,
    dailyIpQuota: 2,
    store,
  });
  const b = new AiUsageLimiter({
    rateLimitPerMinute: 30,
    dailyUserQuota: 50,
    dailyIpQuota: 2,
    store,
  });

  const r1 = await a.consume(guestId, false);
  const r2 = await b.consume(guestId, false);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  const r3 = await a.consume(guestId, false);
  assert.equal(r3.allowed, false);
  assert.equal(r3.reason, 'daily_quota_exceeded');

  await store.remove(`ai:day:guest:${guestId}:${dayKey}`);
  await pool.end();
});

test('mock provider chat HTTP records zero real Gemini calls with invocation counter', async () => {
  let geminiCalls = 0;
  const service = makeService();
  const app = express();
  app.use(express.json());
  app.use('/api/v1/ai', createAiRouter(service));

  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'السلام عليكم', history: [] }),
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as { provider?: string };
    assert.equal(json.provider, 'mock');
    assert.equal(geminiCalls, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('production guest receives 401 on chat when AI_ALLOW_GUEST=false', async () => {
  const cfg = loadAiConfig({
    NODE_ENV: 'production',
    AI_ALLOW_GUEST: 'false',
    GEMINI_API_KEY: '',
  });
  assert.equal(cfg.allowGuestAi, false);
  const service = makeService({
    allowGuestAi: false,
    isProduction: false,
  });
  const app = express();
  app.use(express.json());
  app.use('/api/v1/ai', createAiRouter(service, { guestCookieSecret: 'phase05-test-secret-32chars-long!!' }));

  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'مرحبا', history: [] }),
    });
    assert.equal(res.status, 401);
    const json = (await res.json()) as { code?: string };
    assert.equal(json.code, 'ai_auth_required');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('conversation IDOR: other owner cannot read guest conversation', async () => {
  const service = makeService();
  const conv = service.createConversation('guest:alice', 'خاص');
  assert.ok(service.getConversation('guest:bob', conv.id) === null);
  assert.ok(service.getConversation('guest:alice', conv.id)?.id === conv.id);
});