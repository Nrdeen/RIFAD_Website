import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { AdminAiCommandService } from '../../server/ai/admin/adminService';
import { loadAiConfig, SELECTED_FREE_TIER_TEXT_MODEL } from '../../server/ai/config';
import { AiAssistantService } from '../../server/ai/service';
import { createAiRouter } from '../../server/ai/routes';
import { GeminiAiProvider } from '../../server/ai/geminiProvider';
import { createProviderOutboundGuard } from '../../server/ai/providerOutboundGuard';
import {
  wrapCustomerGeminiClient,
  createGoogleGenAiClient,
  createAdminGeminiTransport,
} from '../../server/ai/geminiSharedTransport';
import {
  ProviderEmergencyStopError,
} from '../../server/ai/gateBEvaluationBudgetController';
import { SharedFreeTierQuotaExceededError } from '../../server/ai/sharedFreeTierQuota.ts';

describe('phase06h-b2 shared free-tier quota (fake transport)', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-sq-'));
  after(() => {
    try {
      fs.rmSync(dataDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  });

  test('customer HTTP chat increments shared quota via outbound guard', async () => {
    const { repo } = createFakeAiRepo();
    const config = loadAiConfig({
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'fake-sq',
      AI_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
      AI_ADMIN_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
      AI_FREE_TIER_SHARED_QUOTA: 'true',
    });
    const guard = createProviderOutboundGuard(config, dataDir, {
      ...process.env,
      AI_FREE_TIER_SHARED_QUOTA: 'true',
    });
    const base = createGoogleGenAiClient(config, {
      models: {
        generateContent: async () => ({ candidates: [{ content: { parts: [{ text: 'cust sq' }] } }] }),
        generateContentStream: async () => {
          throw new Error('unused');
        },
      },
    } as never);
    const client = wrapCustomerGeminiClient(base, guard);
    const service = new AiAssistantService({
      repo,
      config,
      dataDir,
      provider: new GeminiAiProvider(config, repo, client),
    });
    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', createAiRouter(service, { guestCookieSecret: 'sq-test-secret-32-characters!!' }));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'مرحبا', history: [] }),
      });
      assert.equal(res.status, 200);
      assert.ok(guard.sharedQuota);
      assert.equal(guard.sharedQuota.snapshot.globalOutbound, 1);
      assert.equal(guard.sharedQuota.snapshot.customerOutbound, 1);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  test('admin chat tool follow-up counts admin surface in shared pool', async () => {
    const { repo } = createFakeAiRepo();
    let calls = 0;
    const inner = {
      models: {
        generateContent: async () => {
          calls += 1;
          if (calls === 1) {
            return {
              functionCalls: [{ name: 'getMonitoringRiskSummary', args: {} }],
              text: '',
            };
          }
          return { text: 'admin metrics ok' };
        },
      },
    };
    const config = loadAiConfig({
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'fake-sq-admin',
      AI_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
      AI_ADMIN_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
    });
    const adminDir = path.join(dataDir, 'admin-sq');
    const guard = createProviderOutboundGuard(config, adminDir, {
      ...process.env,
      AI_FREE_TIER_SHARED_QUOTA: 'true',
    });
    const transport = createAdminGeminiTransport(config, guard, inner as never);
    const service = new AdminAiCommandService(repo, config, { geminiTransport: transport, dataDir: adminDir });
    await service.conversationStoreReady();
    await service.chat({
      adminUserId: 'usr_admin_sq',
      message: 'summary',
      history: [],
      locale: 'en',
      period: '7d',
    });
    assert.ok(guard.sharedQuota);
    assert.ok(guard.sharedQuota.snapshot.adminOutbound >= 2);
    assert.ok(guard.sharedQuota.snapshot.globalOutbound >= 2);
  });

  test('provider failure after reserve still leaves shared ledger committed', async () => {
    const config = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'x' });
    const dir = path.join(dataDir, 'fail-count');
    const guard = createProviderOutboundGuard(config, dir, {
      MIRBAH_GATE_B_EVAL_BUDGET_ENABLED: 'false',
      AI_FREE_TIER_SHARED_QUOTA: 'true',
    });
    const client = wrapCustomerGeminiClient(
      {
        models: {
          generateContent: async () => {
            throw new Error('upstream fail');
          },
        },
      } as never,
      guard
    );
    const { repo } = createFakeAiRepo();
    const provider = new GeminiAiProvider(config, repo, client);
    try {
      await provider.generateReply({
        userMessage: 'x',
        history: [],
        locale: 'en',
        attachments: [],
        systemInstruction: 's',
        context: { intent: 'general_chat', marketStats: null } as never,
      });
      assert.fail('expected upstream failure');
    } catch {
      /* mapped upstream error is fine */
    }
    assert.equal(guard.sharedQuota?.snapshot.globalOutbound, 1);
  });

  test('emergency stop blocks before shared reserve', () => {
    const config = loadAiConfig({});
    const dir = path.join(dataDir, 'estop');
    const guard = createProviderOutboundGuard(config, dir, {
      MIRBAH_PROVIDER_EMERGENCY_STOP: 'true',
      AI_FREE_TIER_SHARED_QUOTA: 'true',
    });
    assert.throws(
      () => guard.beforeOutbound('customer', 'generateContent'),
      ProviderEmergencyStopError
    );
    assert.equal(guard.sharedQuota?.snapshot.globalOutbound ?? 0, 0);
  });

  test('shared cap exhaustion throws before provider call', () => {
    const config = loadAiConfig({});
    const dir = path.join(dataDir, 'cap');
    const guard = createProviderOutboundGuard(config, dir, {
      AI_FREE_TIER_SHARED_QUOTA: 'true',
      AI_SHARED_DAILY_GLOBAL: '1',
      AI_SHARED_DAILY_CUSTOMER: '1',
      AI_SHARED_DAILY_ADMIN: '1',
    });
    guard.beforeOutbound('customer', 'generateContent').commit();
    assert.throws(
      () => guard.beforeOutbound('customer', 'generateContent'),
      SharedFreeTierQuotaExceededError
    );
  });
});