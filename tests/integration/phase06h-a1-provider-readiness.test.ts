import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { AdminAiCommandService, AdminAiConfigurationError } from '../../server/ai/admin/adminService';
import type { AdminGeminiTransport } from '../../server/ai/admin/adminGeminiAdapter';
import { GateBEvaluationBudgetController, ProviderEmergencyStopError } from '../../server/ai/gateBEvaluationBudgetController';
import { createProviderOutboundGuard } from '../../server/ai/providerOutboundGuard';
import { loadAiConfig } from '../../server/ai/config';

describe('phase06h-a1 H-001 admin gemini transport', () => {
  test('rejects silent mock when key configured without transport', () => {
    const { repo } = createFakeAiRepo();
    const cfg = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-gate-a1-only' });
    assert.throws(
      () => new AdminAiCommandService(repo, cfg),
      (e: unknown) => e instanceof AdminAiConfigurationError
    );
  });

  test('admin adapter uses fake transport', async () => {
    const { repo } = createFakeAiRepo();
    const calls: unknown[] = [];
    const cfg = loadAiConfig({
      AI_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'test-key-gate-a1-only',
      AI_ADMIN_MODEL: 'gemini-3.8-flash',
    });
    assert.equal(cfg.adminModel, 'gemini-3.8-flash');
    assert.notEqual(cfg.adminModel, cfg.model);
    const transport: AdminGeminiTransport = {
      models: {
        generateContent: async (req) => {
          calls.push(req);
          assert.equal((req as { model?: string }).model, 'gemini-3.8-flash');
          return { text: 'admin fake reply' };
        },
      },
    };
    const svc = new AdminAiCommandService(repo, cfg, { geminiTransport: transport, dataDir: os.tmpdir() });
    await svc.conversationStoreReady();
    const res = await svc.chat({
      adminUserId: 'adm-1',
      message: 'hello admin',
      locale: 'en',
      period: 'today',
    });
    assert.equal(res.provider, 'gemini');
    assert.ok(calls.length >= 1);
  });
});

describe('phase06h-a1 H-002/H-003 budget + emergency', () => {
  test('emergency stop blocks outbound', () => {
    const stop = new GateBEvaluationBudgetController(
      { enabled: true, maxOutboundCalls: 10 },
      () => true
    );
    assert.throws(() => stop.reserve('admin', 'admin_generateContent'), ProviderEmergencyStopError);
  });

  test('budget reservation enforced when enabled', () => {
    const ctl = new GateBEvaluationBudgetController({ enabled: true, maxOutboundCalls: 1 }, () => false);
    const a = ctl.reserve('customer', 'generateContent');
    a.commit();
    assert.throws(() => ctl.reserve('customer', 'generateContent'));
  });

  test('emergency stop file blocks guard outbound', () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'h-a1-guard-'));
    const stopFile = path.join(dataDir, '.real-ai-gate-b-stop');
    fs.writeFileSync(stopFile, '1');
    const guard = createProviderOutboundGuard(loadAiConfig({}), dataDir, {
      MIRBAH_EMERGENCY_STOP_FILE: stopFile,
    });
    assert.throws(
      () => guard.beforeOutbound('admin', 'admin_generateContent'),
      ProviderEmergencyStopError
    );
  });
});