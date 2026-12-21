# المرحلة 05A — مخاطر متبقية (من الأدلة الفعلية)

| المعرف | الوصف | الشدة |
| --- | --- | --- |
| GEMINI-LIVE | لم يُختبر Gemini الحي أو تنبيهات Google Cloud | متوسط |
| PG-WITHOUT-HARNESS | 6 اختبارات Postgres تُتخطى بدون `pg17-isolated-harness` (مُسماة في تقرير 01) | تشغيلي |
| PLAYWRIGHT-AUTH | لم يُغطَّ تدفق محادثة مسجّل دخوله في المتصفح (API/وحدة مغطاة) | منخفض |
| PROD-GUEST-HARNESS | سيناريو `prod_guest` في Playwright يعتمد `AI_ALLOW_GUEST=false` دون إقلاع `STORAGE_BACKEND=postgres` كامل | توثيقي |
| QUOTA-RACE | حجز الحصة اليومية ليس SQL شرطيًا واحدًا | منخفض |
| TS-ESLINT | `typescript-eslint` لا يدعم TypeScript 7 في نطاق الأقران؛ ESLint محدود بالسكربتات في Phase 06 | منخفض (أدوات) |

**حكم 05A:** الفجوات المستهدفة أُغلقت؛ البنود أعلاه خارج نطاق 05A أو مؤجلة لـ Phase 06+.