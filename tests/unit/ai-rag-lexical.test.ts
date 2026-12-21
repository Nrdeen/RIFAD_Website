import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { retrieveKnowledgeSnippets } from '../../server/ai/knowledge/ragLexical.ts';

describe('ai-rag-lexical', () => {
  test('retrieves commission topic for Arabic query', () => {
    const hits = retrieveKnowledgeSnippets('كيف أسدد عمولة المنصة', { isAuthenticated: false });
    assert.ok(hits.some((h) => h.id === 'kb_commission' || h.id === 'kb_how'));
  });

  test('auth-only snippets hidden for guests', () => {
    const hits = retrieveKnowledgeSnippets('messages inbox', { isAuthenticated: false });
    assert.equal(hits.some((h) => h.id === 'kb_messages'), false);
  });
});