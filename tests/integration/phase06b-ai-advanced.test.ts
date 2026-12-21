import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';
import { listToolIdsForCaller } from '../../server/ai/tools/registry.ts';
import { MockAiProvider } from '../../server/ai/mockProvider.ts';

describe('Phase 06B AI advanced', () => {
  test('read-only tool registry exposes public tools to guests', () => {
    const guest = listToolIdsForCaller(false);
    assert.ok(guest.includes('searchPublishedListings'));
    assert.ok(!guest.includes('getAccountSummary'));
    const auth = listToolIdsForCaller(true);
    assert.ok(auth.includes('getAccountSummary'));
  });

  test('mock chat returns structured knowledge for help intent', async () => {
    const isolated = await startIsolatedMirbah({
      serveFrontend: true,
      env: {
        AI_PROVIDER: 'mock',
        AI_ASSISTANT_ENABLED: 'true',
        AI_ALLOW_GUEST: 'true',
      },
    });
    try {
      const res = await fetch(`${isolated.baseUrl}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: isolated.baseUrl },
        body: JSON.stringify({ message: 'كيف أضيف إعلان في مرباح؟', locale: 'ar' }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { reply: string; structured?: { version: number } };
      assert.ok(json.reply.length > 10);
      assert.equal(json.structured?.version, 1);
    } finally {
      await isolated.close();
    }
  });


  test('mock provider unit — no empty reply on greeting', async () => {
    const provider = new MockAiProvider();
    const out = await provider.generateReply({
      userMessage: 'السلام عليكم',
      history: [],
      systemInstruction: 'test',
      context: {
        intent: 'greeting',
        normalizedQuery: { rawQuery: '', normalizedText: 'السلام عليكم', searchKeywords: '', detectedDialectTerms: [] },
        listings: [],
        totalMatchingListings: 0,
        breedGuides: [],
        helpTopics: [],
      },
    });
    assert.ok(out.text.length > 3);
  });
});