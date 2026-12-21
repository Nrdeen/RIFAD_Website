import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFakeAiRepo } from '../../tests/helpers/aiTestRepo.ts';
import { loadAiConfig } from '../../server/ai/config.ts';
import { GeminiAiProvider } from '../../server/ai/geminiProvider.ts';

test('B1-A: customer path returns text when Gemini puts text only in candidate parts', async () => {
  const cfg = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'fake-key-for-test' });
  const { repo } = createFakeAiRepo();
  const fakeClient = {
    models: {
      generateContent: async () => ({
        candidates: [{ content: { parts: [{ text: 'Harri guide: see breed prices on Mirbah.' }] } }],
      }),
      generateContentStream: async () => {
        throw new Error('not used');
      },
    },
  };
  const provider = new GeminiAiProvider(cfg, repo, fakeClient as never);
  const out = await provider.generateReply({
    userMessage: 'Harri price guide',
    history: [],
    locale: 'en',
    attachments: [],
    systemInstruction: 'test',
    context: { intent: 'general_chat', marketStats: null } as never,
  });
  assert.ok(out.text.includes('Harri'));
});

test('B1-A: synthesizes customer text when tools ran but final model body is empty', async () => {
  const cfg = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'fake-key-for-test' });
  const { repo } = createFakeAiRepo();
  let calls = 0;
  const fakeClient = {
    models: {
      generateContent: async () => {
        calls += 1;
        if (calls === 1) {
          return {
            functionCalls: [{ name: 'searchPublishedListings', args: { query: 'harri' } }],
            candidates: [{ content: { parts: [{ functionCall: { name: 'searchPublishedListings' } }] } }],
          };
        }
        return { candidates: [{ content: { parts: [{ functionCall: { name: 'noop' } }] } }] };
      },
      generateContentStream: async () => {
        throw new Error('not used');
      },
    },
  };
  const provider = new GeminiAiProvider(cfg, repo, fakeClient as never);
  const out = await provider.generateReply({
    userMessage: 'Harri price guide',
    history: [],
    locale: 'en',
    attachments: [],
    systemInstruction: 'test',
    context: { intent: 'marketplace_search', marketStats: null } as never,
  });
  assert.ok(out.text.length > 10);
  assert.ok(/listing|Mirbah/i.test(out.text));
});