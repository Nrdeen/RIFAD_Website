# المرحلة 06A — تقرير إغلاق فجوات المرحلة 06 (MIRBAH-007A)

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).  
المسار: `C:\Users\nrdan\Desktop\saudiproje-main`.

## ملخص

أُغلقت فجوات أدلة المرحلة 06: إصدارات الأدوات موثّقة، تضارب `typescript-eslint` مع TypeScript 7 مُثبت من الـ peers، نطاق ESLint موسّع لكل `scripts/**/*.mjs` مع خط أساس قبل/بعد، تدقيق npm طازج، تحقق `npm ci --omit=dev`، و3 اختبارات توريد إضافية (المجموع **90** اختباراً؛ الـ **87** السابقة محفوظة).

## حكم المعايير

| المعيار | الحكم |
| --- | --- |
| §3 سلسلة أدوات + إثبات peer TS7 | **PASS** |
| §4–5 ESLint موسّع (سكربتات) + typecheck منفصل | **PARTIAL** — ملفات TS/TSX: **BLOCKED** لـ `typescript-eslint` |
| §6–8 تدقيق / overrides / esbuild | **PASS** (متبقي dev: esbuild 0.18 تحت drizzle-kit) |
| §9 xlsx | **PASS** |
| §10 migrations + devDep drizzle-kit | **PASS** |
| §11 توريد `npm ci` | **PASS** |
| §13 تراجعات + 90 اختبار PG17 | **PASS** |
| §14 سلامة بيانات | **PASS** |

**حكم 06A الإجمالي:** **PARTIAL** — بسبب ESLint على `src/` و`server/` **BLOCKED** حتى يوسّع `typescript-eslint` نطاق peer لـ TS 7 (لا `legacy-peer-deps`).

## اختبارات وخروج

`run-phase06a-verification.mjs` → **0**. مع PG17: **90/90**. بدون PG: **84 pass / 6 skip**.  
`npm run lint:typecheck` **0**؛ `npm run lint:eslint` **0** (9 تحذيرات، 0 أخطاء).

## 17) خلاصة للمنسّق (SAU-19)

- لا commit/push/deploy.
- **Real Gemini NOT TESTED.**
- يتطلب موافقة مشغّل لاحقاً: تثبيت `typescript-eslint` بقوة أو خفض TS إلى &lt;6.1 — **مرفوض في هذه التذكرة** (لا تخفيض TS).