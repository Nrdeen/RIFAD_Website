# MIRBAH-006E — ملخص المنسّق

**الحكم:** **PASS** — جدولة التقارير التلقائية فوق محرك 006D دون محرك ثانٍ.

## §21 — ملخص تنفيذي

| البند | النتيجة |
|--------|---------|
| اختبارات PG17 | **152/152** (الأساس **143** + **9** `phase06e`) |
| تدقيق إنتاج | **0** ثغرات (`npm audit --omit=dev`) |
| Typecheck / build | exit 0 |
| عامل الجدولة | **متوقف افتراضيًا** حتى `ADMIN_REPORT_SCHEDULER_ENABLED=true` |
| ترحيل PG | **0010** جداول جدولة + تنفيذ |
| واجهة | تبويب **التقارير التلقائية** داخل مركز التقارير |
| إشعارات | داخل التطبيق فقط، مع **dedupe** |
| تأكيد إداري | إنشاء/تعديل/حذف/تشغيل فوري يتطلب `confirmed: true` |
| Gemini حي | **REAL GEMINI NOT TESTED** |
| 006F | **NOT STARTED** |

## نقاط تقنية

- `AdminReportScheduleService` يستدعي `AdminReportService.createJob` مع `triggeredByScheduleId` — نفس PDF/XLSX/CSV ولقطة 2.2.
- تكرار يومي/أسبوعي/شهري/ربع سنوي/مخصص/مرة واحدة؛ توقيت افتراضي **Asia/Riyadh**.
- فشل مغلق Postgres لجدولة التقارير (لا JSON صامت في الإنتاج).

**المسار:** `docs/audit/remediation/phase-06e-automated-reporting/` · `21_VERIFICATION_RESULTS.json`