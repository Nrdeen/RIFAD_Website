# Phase 03 — نتائج الاختبارات الأمنية

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).

## أوامر الجودة

| الأمر | النتيجة |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run lint` (typecheck) | PASS |
| `npm run build` | PASS |
| `npm test` | **33 PASS**, **2 SKIP**, **0 FAIL** (35 إجمالي) |

## الحفاظ على اختبارات المرحلة السابقة

اختبارات المرحلة 02B الأصلية (**28**) ما زالت تمرّ ضمن المجموعة (phase1/2/2b + وحدة أخرى).

## اختبارات جديدة (Phase 03)

| الملف | الغرض |
| --- | --- |
| `tests/unit/phase3-auth-client-policy.test.ts` | مواءمة واجهة 12 حرفاً مع الخادم |
| `tests/unit/phase3-split-stores.test.ts` | SEC-SPLIT-01 مخازن JSON للاستفسارات/النشرة |
| `tests/integration/phase3-auth-harness.test.ts` | تسجيل 201، تكرار 202 بلا جلسة، دخول، خروج، تغيير كلمة المرور |
| `tests/integration/phase3-postgres.test.ts` | SEC-RATE-01 Postgres + جداول split — **SKIP** (لا إعداد PG على الجهاز) |

## Postgres

| اختبار | الحالة |
| --- | --- |
| `postgres-discovery.ts` | **BLOCKED** — `no_postgres_config` |
| Rate limit dual-instance PG | **SKIP** |
| ترحيل 0007 على DB حقيقي | **BLOCKED** — يتطلب `npm run db:up` + `--apply` على قاعدة معزولة |