# Customer vs admin separation

| Dimension | Customer (`AiAssistantService`) | Admin (`AdminAiCommandService`) |
|-----------|--------------------------------|----------------------------------|
| Adapter | `GeminiAiProvider` / mock | `AdminGeminiAdapter` / `AdminMockAiProvider` |
| Tools | Marketplace search, account tools | `ADMIN_READ_ONLY_TOOLS` function declarations |
| Auth | Session / guest policy | Admin session + rate limits |
| System prompt | Customer assistant instructions | Admin analytics snapshot + tool orchestration |
| Transport | `wrapCustomerGeminiClient` when guard present | `createAdminGeminiTransport` |
| Shared | `createProviderOutboundGuard`, `AiGlobalProviderBudget`, same `loadAiConfig` |

Mocks remain selectable via `AI_PROVIDER=mock` (non-production).