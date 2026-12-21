import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { loadAiConfig, DEFAULT_AI_MODEL } from '../../server/ai/config';
import { AdminAiCommandService } from '../../server/ai/admin/adminService';
import { createAdminAiRouter } from '../../server/ai/admin/adminRoutes';
import type { AdminGeminiTransport } from '../../server/ai/admin/adminGeminiAdapter';
import { AiAssistantService } from '../../server/ai/service';
import { createAiRouter } from '../../server/ai/routes';
import { GeminiAiProvider } from '../../server/ai/geminiProvider';
import { createProviderOutboundGuard } from '../../server/ai/providerOutboundGuard';
import { wrapCustomerGeminiClient, createGoogleGenAiClient } from '../../server/ai/geminiSharedTransport';
import {
  ProviderEmergencyStopError,
  ProviderEvaluationBudgetExceededError,
} from '../../server/ai/gateBEvaluationBudgetController';

function adminAuth(req: express.Request, _res: express.Response, next: express.NextFunction) {
  (req as { auth: unknown }).auth = {
    user: { id: 'usr_admin_a2', role: 'admin' },
    session: { id: 'sess_a2', userId: 'usr_admin_a2', createdAt: 0, lastSeenAt: 0, expiresAt: 9e15 },
    csrfToken: 'csrf_a2',
  };
  next();
}

describe('phase06h-a2 model config', () => {
  test('AI_MODEL and AI_ADMIN_MODEL resolve independently', () => {
    const cfg = loadAiConfig({
      AI_MODEL: 'gemini-3.5-flash-lite',
      AI_ADMIN_MODEL: 'gemini-3.8-flash',
    });
    assert.equal(cfg.model, 'gemini-3.5-flash-lite');
    assert.equal(cfg.adminModel, 'gemini-3.8-flash');
    const inherit = loadAiConfig({ AI_MODEL: 'gemini-3.5-flash-lite' });
    assert.equal(inherit.adminModel, inherit.model);
  });
});

describe('phase06h-a2 HTTP E2E (fake transport)', () => {
  test('customer /api/v1/ai/chat uses injected gemini client', async () => {
    const { repo } = createFakeAiRepo();
    let outbound = 0;
    const mockClient = {
      models: {
        async generateContent() {
          outbound += 1;
          return { text: 'customer http reply' };
        },
        async generateContentStream() {
          throw new Error('stream not used');
        },
      },
    };
    const config = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'fake-http-key' });
    const service = new AiAssistantService({
      repo,
      config,
      provider: new GeminiAiProvider(config, repo, mockClient as never),
    });
    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', createAiRouter(service, { guestCookieSecret: 'a2-test-secret-32-characters!!' }));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'السلام عليكم', history: [] }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { provider: string; reply: string };
      assert.equal(json.provider, 'gemini');
      assert.match(json.reply, /customer http/i);
      assert.ok(outbound >= 1);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  test('customer /api/v1/ai/chat/stream SSE with fake stream', async () => {
    const { repo } = createFakeAiRepo();
    const mockClient = {
      models: {
        async generateContent() {
          return { text: 'unused' };
        },
        async generateContentStream() {
          async function* chunks() {
            yield { text: 'stream ' };
            yield { text: 'ok' };
          }
          return chunks();
        },
      },
    };
    const config = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'fake-stream' });
    const service = new AiAssistantService({
      repo,
      config,
      provider: new GeminiAiProvider(config, repo, mockClient as never),
    });
    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', createAiRouter(service, { guestCookieSecret: 'a2-test-secret-32-characters!!' }));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'hello stream', history: [] }),
      });
      assert.equal(res.status, 200);
      const body = await res.text();
      assert.match(body, /stream/);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  test('admin /api/v1/admin/ai/chat tool round-trip over HTTP', async () => {
    const { repo } = createFakeAiRepo();
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2-admin-http-'));
    const modelsUsed: string[] = [];
    const transport: AdminGeminiTransport = {
      models: {
        async generateContent(req) {
          modelsUsed.push(String((req as { model?: string }).model));
          if (modelsUsed.length === 1) {
            return {
              functionCalls: [{ name: 'getMonitoringRiskSummary', args: {} }],
              text: '',
            };
          }
          return { text: 'Admin HTTP tool summary.' };
        },
      },
    };
    const cfg = loadAiConfig({
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'fake-admin',
      AI_ADMIN_MODEL: 'gemini-3.8-flash',
    });
    const service = new AdminAiCommandService(repo, cfg, { geminiTransport: transport, dataDir });
    await service.conversationStoreReady();
    const app = express();
    app.use(express.json());
    app.use(adminAuth);
    app.use('/api/v1/admin/ai', createAdminAiRouter(service));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/admin/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'monitoring', locale: 'en', period: '7d' }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { provider: string };
      assert.equal(json.provider, 'gemini');
      assert.ok(modelsUsed.length >= 2);
      assert.ok(modelsUsed.every((m) => m === 'gemini-3.8-flash'));
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});

describe('phase06h-a2 runtime paths (fake client)', () => {
  test('retry succeeds after transient 503', async () => {
    const { repo } = createFakeAiRepo();
    let attempts = 0;
    const mockClient = {
      models: {
        async generateContent() {
          attempts += 1;
          if (attempts === 1) {
            const err = Object.assign(new Error('unavailable'), { status: 503 });
            throw err;
          }
          return { text: 'recovered' };
        },
      },
    };
    const config = loadAiConfig(
      { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k', AI_MODEL: 'gemini-3.5-flash-lite' },
      { timeoutMs: 8000 }
    );
    const provider = new GeminiAiProvider(config, repo, mockClient as never);
    const out = await provider.generateReply({
      userMessage: 'test retry',
      history: [],
      systemInstruction: 'sys',
      context: { intent: 'greeting' } as never,
    });
    assert.equal(out.text, 'recovered');
    assert.ok(attempts >= 2);
  });

  test('model fallback uses secondary candidate on NOT_FOUND', async () => {
    const { repo } = createFakeAiRepo();
    const modelsTried: string[] = [];
    const mockClient = {
      models: {
        async generateContent(req: { model: string }) {
          modelsTried.push(req.model);
          if (req.model === DEFAULT_AI_MODEL) {
            const err = Object.assign(new Error('RESOURCE_EXHAUSTED quota'), { status: 429 });
            throw err;
          }
          return { text: 'secondary ok' };
        },
      },
    };
    const config = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' }, { timeoutMs: 8000 });
    const provider = new GeminiAiProvider(config, repo, mockClient as never);
    (provider as unknown as { hasClientOverride: boolean }).hasClientOverride = false;
    const out = await provider.generateReply({
      userMessage: 'fallback',
      history: [],
      systemInstruction: 'sys',
      context: { intent: 'greeting' } as never,
    });
    assert.equal(out.text, 'secondary ok');
    assert.ok(modelsTried.includes('gemini-3.5-flash-lite'));
  });

  test('outbound guard wraps generateContent and stream', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2-guard-'));
    const guard = createProviderOutboundGuard(loadAiConfig({}), dataDir, {
      MIRBAH_PROVIDER_EMERGENCY_STOP: 'true',
    });
    const base = createGoogleGenAiClient(
      loadAiConfig({ GEMINI_API_KEY: 'guard-test', AI_PROVIDER: 'gemini' }),
      {
        models: {
          generateContent: async () => ({ text: 'x' }),
          generateContentStream: async () => {
            async function* empty() {
              yield { text: 's' };
            }
            return empty();
          },
        },
      } as never
    );
    const wrapped = wrapCustomerGeminiClient(base, guard);
    await assert.rejects(() => wrapped.models.generateContent({ model: 'm', contents: [] }), ProviderEmergencyStopError);
    await assert.rejects(
      () => wrapped.models.generateContentStream({ model: 'm', contents: [] }),
      ProviderEmergencyStopError
    );
  });

  test('eval budget exhaust blocks concurrent outbound', () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2-budget-'));
    const guard = createProviderOutboundGuard(loadAiConfig({}), dataDir, {
      MIRBAH_GATE_B_EVAL_BUDGET_ENABLED: 'true',
      MIRBAH_GATE_B_EVAL_MAX_OUTBOUND: '1',
    });
    const slot = guard.beforeOutbound('customer', 'generateContent');
    slot.commit();
    assert.throws(() => guard.beforeOutbound('admin', 'admin_generateContent'), ProviderEvaluationBudgetExceededError);
  });
});