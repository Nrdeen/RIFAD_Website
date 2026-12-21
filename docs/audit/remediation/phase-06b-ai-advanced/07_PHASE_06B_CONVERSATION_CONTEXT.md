# Conversation context

**Module:** `server/ai/conversationContext.ts`

- Keeps up to **12** recent user/assistant turns for provider input.
- Builds a **filter summary** string from prior user messages (breed, region, price hints) without cross-user storage.
- `gatherMarketplaceContext` receives `isAuthenticated` and `viewerUserId` for tool access class and account summary only.

No persistent memory beyond existing `conversationsStore` per conversation ID; no training on user data.