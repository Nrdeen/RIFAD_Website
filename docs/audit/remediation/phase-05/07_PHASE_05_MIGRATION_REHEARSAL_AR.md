# المرحلة 05 — تدريب ترحيل

لا ترحيل مخططات جديدة في 05. الحصص تستخدم جدول `rate_limit_buckets` الموجود (ترحيل 0007).

| خطوة | نتيجة |
| --- | --- |
| `run-phase03c-rehearsal.mjs` | **PASS** — `liveStoreMatches03a: true` |
| `run-phase04a-verification.mjs` | **PASS** — Playwright مالي + HTTP |
| بيانات `data/store.json` قبل/بعد | **بدون تغيير** (انظر manifest 08) |

عزل PG للحصة: نفس دليل 04A (`09_PHASE_05_ISOLATED_PG_HARNESS_GUIDE_AR.md`).