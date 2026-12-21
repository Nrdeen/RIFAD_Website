import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { createFakeAiRepo } from '../helpers/aiTestRepo.ts';
import { loadAiConfig, SELECTED_FREE_TIER_TEXT_MODEL } from '../../server/ai/config.ts';
import { GeminiAiProvider } from '../../server/ai/geminiProvider.ts';
import { B1_ADMIN_MODEL, B1_CUSTOMER_MODEL } from '../../server/ai/gateB1FreeTierQuota.ts';

afterEach(() => {
  delete process.env.MIRBAH_B1_DISABLE_MODEL_FALLBACK;
});

test('selected B1 admin constant matches owner flash-lite choice', () => {
  assert.equal(B1_CUSTOMER_MODEL, SELECTED_FREE_TIER_TEXT_MODEL);
  assert.equal(B1_ADMIN_MODEL, SELECTED_FREE_TIER_TEXT_MODEL);
});

test('fake transport: single model when B1 fallback disabled (no paid secondary)', async () => {
  process.env.MIRBAH_B1_DISABLE_MODEL_FALLBACK = 'true';
  const modelsHit: string[] = [];
  const cfg = loadAiConfig({
    AI_PROVIDER: 'gemini',
    GEMINI_API_KEY: 'fake-key',
    AI_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
    AI_ADMIN_MODEL: SELECTED_FREE_TIER_TEXT_MODEL,
  });
  const { repo } = createFakeAiRepo();
  const fakeClient = {
    models: {
      generateContent: async (req: { model?: string }) => {
        modelsHit.push(String(req.model || cfg.model));
        return { candidates: [{ content: { parts: [{ text: 'ok' }] } }] };
      },
      generateContentStream: async () => {
        throw new Error('not used');
      },
    },
  };
  const provider = new GeminiAiProvider(cfg, repo, fakeClient as never);
  await provider.generateReply({
    userMessage: 'test',
    history: [],
    locale: 'en',
    attachments: [],
    systemInstruction: 'sys',
    context: { intent: 'general_chat', marketStats: null } as never,
  });
  assert.equal(modelsHit.length, 1);
  assert.equal(modelsHit[0], SELECTED_FREE_TIER_TEXT_MODEL);
});