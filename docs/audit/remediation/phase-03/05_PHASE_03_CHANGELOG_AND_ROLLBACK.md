# Phase 03 — سجل التغييرات والتراجع

## حزمة التراجع

- الأساس: `C:\Users\nrdan\Desktop\mirbah-phase03-rollback-20261217` (ملفات ما قبل 03)
- نسخة إضافية: `C:\Users\nrdan\Desktop\mirbah-phase3-rollback-20261217`

## ملفات معدّلة/مضافة (أبرزها)

| منطقة | مسارات |
| --- | --- |
| Split data | `server/splitData/*`, `server.ts` (توصيل) |
| Schema / migration | `server/db/schema.ts`, `drizzle/0007_*`, `drizzle/meta/_journal.json` |
| Rate limit | `server/auth/rateLimit.ts`, `server/auth/rateLimitStore.ts`, `server/auth/routes.ts` |
| AI conversations PG | `server/ai/conversationsStore.ts`, `server/ai/service.ts`, `server/ai/usageLimiter.ts` |
| Prod gates | `server/config.ts` |
| UI password | `src/lib/auth-validation.ts`, `src/components/AuthView.tsx` |
| سكربتات | `scripts/postgres-discovery.ts`, `run-drizzle-migrate.ts`, `data-integrity-manifest.mjs`, `playwright-phase03-auth.mjs`, `run-phase03-verification.mjs` |
| اختبارات | `tests/unit/phase3-*`, `tests/integration/phase3-*`, `tests/unit/phase1-guards.test.ts` |

## استعادة

1. أوقف الخوادم المعزولة.
2. انسخ من حزمة التراجع فوق `saudiproje-main` مع الحفاظ على المسارات.
3. `npm test` — توقّع 28/28 قبل اختبارات phase3 (احذف ملفات phase3 إن أردت العدد القديم فقط).