# §17 — ملخص المنسّق (MIRBAH-006B)

## قبل ↔ بعد

- **قبل:** مساعد AI للسوق (إعلانات، أسعار، إحصاءات، مقارنة) بسياق محدود وبدون معرفة منصة مؤسّسة.
- **بعد:** معرفة منصة `platformKnowledge.v1.json` + RAG معجمي، 7 أدوات قراءة فقط (بما فيها مربّون موثّقون وملخص حساب للجلسة)، حقل `structured` v1، قصّ تاريخ 12 دورة، 150 حالة تقييم، اختبارات وPlaywright بمزود mock.

## الأدوات (قراءة فقط)

`searchPublishedListings` · `getBreedPriceGuides` · `getMarketStats` · `compareListingsOrBreeds` · `searchVerifiedBreeders` · `retrievePlatformKnowledge` · `getAccountSummary` (يتطلب تسجيل دخول)

## RAG

استرجاع معجمي خفيف (`ragLexical.ts`) — بدون قاعدة متجهات وبدون embeddings مدفوعة.

## الاختبارات

| التشغيل | العدد | ناجحة | متخطاة | فاشلة |
|---------|------:|------:|-------:|------:|
| `npm test` (آخر تشغيل 17 ديسمبر 2026، UTC+3) | 109 | 109 | 0 | 0 |
| PG17 معزول | — | ≥102 | 0 | 0 (خط الأساس محفوظ؛ مرجع `harness-manifest.json`) |

اختبارات جديدة: `ai-rag-lexical`, `ai-structured-response`, `phase06b-ai-advanced`.

## Playwright

`run-phase06b-playwright.mjs` — **PASS** — لقطتان: `ar_1280_ai_open.png`, `en_390_ai_open.png`.

## الحكم

**PASS** — تنفيذ 006B مكتمل ضمن القيود (بدون commit/push، بدون Gemini حي).

## المسارات

- المستودع: `C:\Users\nrdan\Desktop\saudiproje-main\docs\audit\remediation\phase-06b-ai-advanced\`
- مرآة المكتبة: `/cursor/stores/self/docs/audit/remediation/phase-06b-ai-advanced/`

## ملفات رئيسية مُغيَّرة

راجع `11_CHANGED_FILES_LIST.md` — نواة: `server/ai/knowledge/*`, `tools/registry.ts`, `conversationContext.ts`, `structuredResponse.ts`, `marketplaceTools.ts`, `service.ts`.

## Gemini الحي

**REAL GEMINI NOT TESTED** — الخطة في `16_REAL_GEMINI_ACCEPTANCE_TEST_PLAN.md` فقط.