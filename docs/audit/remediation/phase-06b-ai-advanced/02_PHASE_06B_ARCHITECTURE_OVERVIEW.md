# Phase 06B — architecture overview

```mermaid
flowchart LR
  Client[AiAssistantWidget] --> API["POST /api/v1/ai/chat"]
  API --> Svc[ai/service.ts]
  Svc --> Ctx[conversationContext.ts]
  Svc --> Mkt[gatherMarketplaceContext + RAG]
  Svc --> Prov{AI_PROVIDER}
  Prov -->|mock/tests| Mock[mockProvider.ts]
  Prov -->|prod| Gemini[geminiProvider.ts]
  Mkt --> Tools[marketplaceTools executors]
  Tools --> Repo[(Repository read-only)]
  Svc --> Struct[structuredResponse.ts]
  Mkt --> KB[(platformKnowledge.v1.json)]
  Mkt --> RAG[ragLexical.ts]
```

- **Knowledge:** `server/ai/knowledge/platformKnowledge.v1.json` — IDs, AR/EN, routes, `accessClass`, `sourceRef` from router/views.
- **RAG:** lexical scoring in `ragLexical.ts` (no vector DB, no paid embeddings).
- **Tools:** catalog in `server/ai/tools/registry.ts`; execution remains in `marketplaceTools.ts`.
- **Security:** Phase 05/05A guardrails unchanged; tools are `mutating: false` only.