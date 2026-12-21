# تدريب الترحيل — 03B

## نُفِّذ على PG معزول

| خطوة | النتيجة |
| --- | --- |
| Drizzle dry-run | PASS |
| Drizzle apply fresh (0000–0007) | PASS |
| JSON seed (`createSeedData`) | PASS (بعد إصلاح السكربت) |
| JSON import `--truncate` | PASS |
| JSON dry-run بعد امتلاء DB | رفض متوقع (PARTIAL) |
| pg_dump | PASS |
| ترقية 0007 على DB فرعية | PASS |
| pg_restore | PARTIAL (exit 1) |

لا استيراد من `data/store.json` الحي.