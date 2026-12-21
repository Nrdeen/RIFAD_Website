import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import express from 'express';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { loadAiConfig } from '../../server/ai/config';
import { AdminAiCommandService } from '../../server/ai/admin/adminService';
import { createAdminAiRouter } from '../../server/ai/admin/adminRoutes';
import { AdminGeminiAdapter, type AdminGeminiTransport } from '../../server/ai/admin/adminGeminiAdapter';
import { buildAdminAnalyticsSnapshot } from '../../server/ai/admin/adminAnalytics';
import { buildDeterministicExecutiveBrief } from '../../server/ai/admin/adminBrief';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

describe('phase06c admin AI command center', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06c-admin-'));
  test('non-admin cannot access admin ai routes', async () => {
    const { repo } = createFakeAiRepo();
    const service = new AdminAiCommandService(repo, { ...loadAiConfig({}), providerMode: 'mock' }, { dataDir });
    const app = express();
    app.use(express.json());
    app.use('/api/v1/admin/ai', createAdminAiRouter(service));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
  const res = await fetch(`http://127.0.0.1:${port}/api/v1/admin/ai/status`);
    server.close();
    assert.notEqual(res.status, 200);
  });

  test('admin chat mock returns structured metrics', async () => {
    const { repo } = createFakeAiRepo();
    const service = new AdminAiCommandService(
      repo,
      { ...loadAiConfig({ AI_PROVIDER: 'mock' }), providerMode: 'mock' },
      { dataDir }
    );
    await service.conversationStoreReady();
    const out = await service.chat({
      adminUserId: 'usr_admin_1',
      message: 'ملخص المراجعة والبلاغات',
      history: [],
    });
    assert.equal(out.structured.version, 1);
    assert.match(out.reply, /بلاغ|مراجعة|Moderation|reports/i);
    assert.ok(out.structured.metrics?.overview.listings);
    assert.ok(out.structured.metrics?.domains?.A);
    assert.ok(out.conversationId);
  });

  test('executive brief v2 has thirteen sections', async () => {
    const { repo } = createFakeAiRepo();
    const snapshot = await buildAdminAnalyticsSnapshot(repo, '7d');
    const brief = buildDeterministicExecutiveBrief(snapshot);
    assert.equal(brief.version, 3);
    assert.equal(brief.sectionsV2.length, 15);
    assert.equal(brief.period, '7d');
  });

  test('admin conversations are isolated per admin user', async () => {
    const { repo } = createFakeAiRepo();
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'admconv-'));
    const service = new AdminAiCommandService(
      repo,
      { ...loadAiConfig({ AI_PROVIDER: 'mock' }), providerMode: 'mock' },
      { dataDir }
    );
    await service.conversationStoreReady();
    const a = await service.chat({ adminUserId: 'admin-a', message: 'مرحبا', history: [] });
    const b = await service.chat({ adminUserId: 'admin-b', message: 'hello', history: [] });
    assert.notEqual(a.conversationId, b.conversationId);
    assert.ok(service.listConversations('admin-a').some((c) => c.id === a.conversationId));
    assert.ok(service.listConversations('admin-b').some((c) => c.id === b.conversationId));
    assert.equal(
      service.listConversations('admin-b').some((c) => c.id === a.conversationId),
      false
    );
    assert.ok(service.deleteConversation('admin-a', String(a.conversationId)));
    assert.equal(
      service.listConversations('admin-a').some((c) => c.id === a.conversationId),
      false
    );
  });

  test('admin gemini adapter uses mocked transport orchestration', async () => {
    const { repo } = createFakeAiRepo();
    let calls = 0;
    const transport: AdminGeminiTransport = {
      models: {
        async generateContent() {
          calls += 1;
          if (calls === 1) {
            return {
              functionCalls: [{ name: 'getExecutiveDashboardMetrics', args: {} }],
              text: '',
            };
          }
          return { text: 'تقرير إداري من الأدوات.' };
        },
      },
    };
    const adapter = new AdminGeminiAdapter(repo, transport, 'gemini-test-admin-model');
    const snapshot = await buildAdminAnalyticsSnapshot(repo);
    const out = await adapter.generateReply({
      userMessage: 'أعطني لوحة القيادة',
      history: [],
      snapshot,
    });
    assert.equal(out.provider, 'gemini');
    assert.ok(calls >= 2);
    assert.match(out.text, /إداري|تقرير/);
  });
});