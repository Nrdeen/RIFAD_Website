# Phase 03 — مصفوفة تدقيق المخطط (Schema Audit)

| كيان JSON (قديم) | جدول Postgres | حالة التطوير JSON | إنتاج |
| --- | --- | --- | --- |
| `inquiries.json` | `contact_inquiries` | `JsonInquiryStore` | `PostgresInquiryStore` |
| `newsletter-subscribers.json` | `newsletter_subscribers` | `JsonNewsletterStore` | `PostgresNewsletterStore` |
| `ai-conversations.json` | `ai_conversation_records` (JSONB) | `AiConversationStore` file | نفس الصنف + `persistence: postgres` |
| `rate-limit-buckets.json` | `rate_limit_buckets` | `JsonFileRateLimitStore` | `PostgresRateLimitStore` |
| `store.json` (سوق) | جداول موجودة 0000–0006 | `JsonMarketplaceRepository` | `PostgresMarketplaceRepository` |

ترحيل additive: `drizzle/0007_split_data_and_rate_limits.sql`.