import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  summarizeConversationFilters,
  trimChatHistory,
} from '../../server/ai/conversationContext';

describe('ai conversation intelligence', () => {
  test('trimChatHistory keeps last 12 turns', () => {
    const history = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? ('user' as const) : ('assistant' as const),
      content: `turn-${i}`,
    }));
    const trimmed = trimChatHistory(history);
    assert.equal(trimmed.length, 12);
    assert.equal(trimmed[0].content, 'turn-8');
  });

  test('summarizeConversationFilters merges multi-turn breed and region hints', () => {
    const summary = summarizeConversationFilters(
      [
        { role: 'user', content: 'أبغى نعيمي' },
        { role: 'assistant', content: 'أي منطقة؟' },
      ],
      'في الرياض تحت 3000'
    );
    assert.match(summary.activeFiltersSummary, /breed:|region:|maxPrice:|\|/);
    assert.equal(summary.truncated, false);
  });
});