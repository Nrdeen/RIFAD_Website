# تدريب الترحيل — 03C

سكربت: `node scripts/run-phase03c-rehearsal.mjs`  
نتائج JSON: `rehearsal-verification-results.json` — **`phaseVerdict`: PASS**

| خطوة | النتيجة |
| --- | --- |
| Drizzle تطبيق كامل على قاعدة فرعية | PASS |
| بذرة JSON تركيبية | PASS |
| `--preflight-only` / `--dry-run` | PASS |
| استيراد `--truncate` | PASS |
| مصالحة `verify-pg-migration` | PASS |
| رفض استيراد مكرر بدون truncate | PASS (متوقع فشل) |
| FK غير صالح preflight | PASS (تحذيرات) |
| `pg_dump` قاعدة ممتلئة | PASS |
| `--through 0006` ثم تطبيق 0007 | PASS |
| جدول `rate_limit_buckets` بعد 0007 | PASS |
| `pg_restore` | PASS (خرج 0) |
| مصالحة مستخدمين بعد الاستعادة | PASS (5 مستخدمين) |
| استرداد فشل استيراد | PASS |
| `npm test` | PASS 42/42 |

لا استيراد من `data/store.json` الحي.