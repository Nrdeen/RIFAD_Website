# MIRBAH-006F — ملخص المنسّق (§25)

**الحكم:** **PASS** — مركز مراقبة وتنبيهات حتمي (إشارات فقط) فوق أساس 006E.

## ملخص تنفيذي

| البند | النتيجة |
|--------|---------|
| بوابة 006E (§3) | **PROCEED** — انظر `02_PHASE_06E_EVIDENCE_CLOSURE.md` |
| اختبارات PG17 | **161/161** (الأساس **152** + **9** `phase06f`) |
| تدقيق إنتاج | **0** (`npm audit --omit=dev`) |
| Typecheck / build | exit 0 |
| عامل التقييم | **معطّل افتراضيًا** (`ADMIN_MONITORING_EVALUATOR_ENABLED`) |
| ترحيل PG | **0011** `admin_monitoring_alert_records` |
| واجهة | قسم **مركز المراقبة والتنبيهات** (`monitoring-risk`) |
| إشعارات | داخل التطبيق، **dedupe** بالبصمة |
| إجراء تلقائي | **لا** — لا تعليق/رفض/عمولات تلقائية |
| أداة AI | `getMonitoringRiskSummary` قراءة فقط |
| Gemini حي | **REAL GEMINI NOT TESTED** |
| 006G | **لم يُنفَّذ** (توقف عند 006F) |

## مسارات

- المستودع: `C:\Users\nrdan\Desktop\saudiproje-main`
- الحزمة: `docs/audit/remediation/phase-06f-intelligent-monitoring/`
- نتائج التحقق: `26_VERIFICATION_RESULTS.json`

## تقني مختصر

- محرك: `server/admin/monitoring/*` — قواعد مُصدَّرة، بصمات، تبريد، دورة حياة (فتح / إقرار / إسناد / حل / تجاهل).
- API: `/api/v1/admin/monitoring/*` خلف `requireAdmin`.
- تقارير: قسم مخصص `monitoring_risk_center` في التقارير المخصصة / الموجز.