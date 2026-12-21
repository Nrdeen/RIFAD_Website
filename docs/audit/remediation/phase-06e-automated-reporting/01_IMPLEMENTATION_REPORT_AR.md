# تقرير تنفيذ 006E (عربي)

امتداد **مركز التقارير الذكية** بجدولة إدارية دائمة تعيد استخدام `AdminReportService.createJob` — لا مسار توليد منفصل.

- **API:** `/api/v1/admin/reports/schedules*` + إشعارات الجدولة.
- **عامل خلفي:** `AdminReportScheduleWorker` — معطّل ما لم يُضبط `ADMIN_REPORT_SCHEDULER_ENABLED=true`.
- **واجهة:** تبويب «التقارير التلقائية» في `AdminIntelligentReportsSection`.