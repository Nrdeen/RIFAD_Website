# RAG design (006B)

## Choice

**Lexical hybrid (BM25-style token overlap + Arabic normalization)** implemented in `server/ai/knowledge/ragLexical.ts`.

## Rationale

- No new infrastructure (vector DB, embedding API) per ticket constraints.
- Deterministic in tests; aligns with existing `saudiQueryNormalizer` patterns.
- Snippets are small; top-k (default 4) injected into system prompt as `[معرفة المنصة — RAG]`.

## Pipeline

1. User message (+ optional intent) normalized.
2. Score all KB entries; filter by `accessClass` vs guest/auth.
3. Return `AiKnowledgeSnippet[]` to `gatherMarketplaceContext` and `executeRetrievePlatformKnowledgeTool`.
4. `finalizeResponse` may map snippets to `structured.links`.

## Limits

- Not semantic paraphrase retrieval; long-form doc search is out of scope.
- English queries use same token pipeline with EN bodies.