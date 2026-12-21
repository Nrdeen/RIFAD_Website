import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { loadAiConfig } from '../../server/ai/config';
import { createFakeAiRepo } from '../helpers/aiTestRepo';

function makeTestAiConfig(overrides: Partial<import('../../server/ai/types').AiConfig> = {}) {
  return {
    ...loadAiConfig({}),
    providerMode: 'mock' as const,
    geminiApiKey: '',
    timeoutMs: 5000,
    rateLimitPerMinute: 20,
    dailyUserQuota: 50,
    dailyIpQuota: 50,
    ...overrides,
  };
}

describe('phase06ba gemini adapter orchestration (mocked transport)', () => {
  test('authenticated turn exposes 7 tools and executes retrievePlatformKnowledge via adapter', async () => {
    const { AiAssistantService } = await import('../../server/ai/service');
    const { GeminiAiProvider } = await import('../../server/ai/geminiProvider');
    const { repo } = createFakeAiRepo();

    const recordedConfigs: unknown[] = [];
    let callIndex = 0;
    const mockClient: { models: { generateContent: (req: { config?: unknown }) => Promise<unknown> } } = {
      models: {
        async generateContent(req) {
          recordedConfigs.push(req.config);
          callIndex += 1;
          if (callIndex === 1) {
            return {
              candidates: [{ content: { role: 'model', parts: [] } }],
              functionCalls: [
                { id: 'fc_kb', name: 'retrievePlatformKnowledge', args: { query: 'كيف أنشر إعلان' } },
              ],
              text: '',
            };
          }
          return { text: 'لنشر إعلان تحتاج حساب بائع من صفحة إضافة إعلان.' };
        },
      },
    };

    const config = makeTestAiConfig({
      providerMode: 'gemini',
      geminiApiKey: 'test-key',
      timeoutMs: 4000,
    });
    const service = new AiAssistantService({
      repo,
      config,
      provider: new GeminiAiProvider(config, repo, mockClient as never),
    });

    const res = await service.chat({
      actorKey: 'usr_gem_adapter',
      isAuthenticated: true,
      message: 'كيف أنشر إعلان على المنصة؟',
      history: [],
    });

    assert.equal(res.provider, 'gemini');
    const tools = (recordedConfigs[0] as { tools?: Array<{ functionDeclarations: unknown[] }> })?.tools;
    assert.ok(tools && tools[0].functionDeclarations.length === 7);
    assert.match(res.reply, /إعلان|نشر|حساب/);
    assert.equal(res.structured?.version, 1);
    assert.ok((res.structured?.links?.length || 0) > 0);
  });

  test('guest bundle omits getAccountSummary declaration', async () => {
    const { GeminiAiProvider } = await import('../../server/ai/geminiProvider');
    const { repo } = createFakeAiRepo();
    const configs: unknown[] = [];
    const mockClient = {
      models: {
        async generateContent(req: { config?: unknown }) {
          configs.push(req.config);
          return { text: 'مرحباً!' };
        },
      },
    };
    const config = makeTestAiConfig({ providerMode: 'gemini', geminiApiKey: 'k', timeoutMs: 3000 });
    const provider = new GeminiAiProvider(config, repo, mockClient as never);
    await provider.generateReply({
      userMessage: 'أبغى نعيمي الرياض',
      history: [],
      systemInstruction: 'sys',
      context: { intent: 'marketplace_search', clarificationStage: 'execute_search' } as never,
      isAuthenticated: false,
      viewerUserId: null,
    });
    const decls = (configs[0] as { tools: Array<{ functionDeclarations: { name: string }[] }> }).tools[0]
      .functionDeclarations;
    assert.equal(decls.length, 6);
    assert.ok(!decls.some((d) => d.name === 'getAccountSummary'));
  });
});