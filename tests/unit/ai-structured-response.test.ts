import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  buildStructuredResponseV1,
  validateStructuredResponseV1,
} from '../../server/ai/structuredResponse.ts';

describe('ai-structured-response', () => {
  test('builds v1 envelope', () => {
    const s = buildStructuredResponseV1({
      reply: 'مرحباً',
      cards: [],
      suggestedFollowUps: ['أبي نعيمي'],
    });
    assert.equal(s.version, 1);
    assert.equal(s.followUps.length, 1);
  });

  test('rejects oversized text', () => {
    assert.equal(validateStructuredResponseV1({ version: 1, text: 'x'.repeat(20_000), followUps: [] }), null);
  });
});