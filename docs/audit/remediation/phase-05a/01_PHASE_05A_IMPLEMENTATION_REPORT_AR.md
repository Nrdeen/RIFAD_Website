# المرحلة 05A — تقرير إغلاق فجوات الأدلة (MIRBAH-006A)

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).  
المسار: `C:\Users\nrdan\Desktop\saudiproje-main`.  
**النطاق:** إغلاق فجوات Phase 05 فقط — **ليس** Phase 06.

## 1) ما أُضيف

- **ميزانية يومية عالمية للمزود** (`AI_GLOBAL_DAILY_PROVIDER_QUOTA`) عبر `AiGlobalProviderBudget` ومفتاح Postgres `ai:provider:global:{UTC-day}`.
- رفض `ai_budget_not_configured` في الإنتاج عند وجود مفتاح Gemini دون ضبط الحد العالمي.
- رفض `ai_global_budget_exceeded` **قبل** استدعاء المزود (عداد mock لا يزيد عند الرفض).
- اختبارات `sec-ai-phase05a.test.ts` (حقن، XSS، ميزانية، PG، إنتاج بلا mock صامت).
- Playwright موسّع (`run-phase05a-playwright.mjs`): ضيف dev/prod-policy، عربي/إنجليزي، سطح مكتب/جوال.
- إصلاح TypeScript: `acceptedOfferRow` في `postgresRepository.ts` (خطأ كان يمنع `typecheck`).

## 2) اختبارات

| تشغيل | مسجّلة | ناجحة | متخطاة | خروج |
| --- | ---: | ---: | ---: | ---: |
| بدون PG | 87 | 81 | 6 | 0 |
| مع PG17 معزول | 87 | 87 | 0 | 0 |

**التخطي الستة بدون PG (مُسمّاة، ليست فجوة):**

1. `SEC-RATE-01 postgres rate limit shared across limiter instances` — `tests/integration/phase3-postgres.test.ts`
2. `postgres discovery reports split tables after migrations` — نفس الملف
3. `SEC-AI-01 postgres shared ai daily quota across AiUsageLimiter instances` — `sec-ai-phase05.test.ts`
4. `global provider budget shared across two budget instances on Postgres` — `sec-ai-phase05a.test.ts`
5. `last global budget unit: concurrent consume allows only one winner` — `sec-ai-phase05a.test.ts`
6. `SEC-AI-01 postgres shared ai daily quota across AiUsageLimiter instances` — `sec-ai-phase05a.test.ts`

## 3) تراجعات

`run-phase03c-rehearsal.mjs` **PASS**؛ `run-phase04a-verification.mjs` **PASS**؛ `run-phase05-verification.mjs` **PASS**.

## 4) أوامر خروج

| أمر | خروج |
| --- | ---: |
| `npm run typecheck` | 0 |
| `npm run lint` | 0 |
| `npm run build` | 0 |
| `npm test` (PG17 env) | 0 |
| `run-phase05a-verification.mjs` | 0 |
| `run-phase05a-playwright.mjs` | 0 |

**Real Gemini NOT TESTED.**

## 17) الخلاصة للمنسّق

| المحور | الحكم |
| --- | --- |
| مصفوفة القبول (02) + حدود AI (03) | **PASS** |
| ميزانية عالمية + اختبارات PG/تزامن | **PASS** |
| اختبارات أمن إضافية + تسريب حزمة | **PASS** |
| Playwright موسّع (mock) | **PASS** |
| اختبارات 87/0 skip مع PG17 | **PASS** |
| Gemini حي / OCI | **NOT TESTED** |

**حكم 05A:** **PASS** — فجوات الأدلة المطلوبة أُغلقت؛ يبقى التحقق الحي بمفتاح Gemini خارج النطاق.

## 18) ملفات معدّلة (بدون commit)

- `server/ai/globalProviderBudget.ts` (جديد)
- `server/ai/config.ts`, `types.ts`, `service.ts`
- `src/lib/api.ts`
- `tests/integration/sec-ai-phase05a.test.ts` (جديد)
- `tests/integration/sec-ai-phase05.test.ts`
- `server/repositories/postgresRepository.ts`
- `scripts/playwright-phase05a-ai.mjs`, `run-phase05a-playwright.mjs`, `run-phase05a-verification.mjs`