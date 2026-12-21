# تحقيق أمن التبعيات — MIRBAH-006D-B-PRE

**الوضع:** تحقيق **قراءة فقط** — لم يُغيّر `package.json` ولا `package-lock.json` (انظر `08_INTEGRITY_VERIFICATION.json`).

**الخط الأساس:** 8 ثغرات إنتاج (`--omit=dev`): **2 عالية**، **6 متوسطة** — كلها مرتبطة بشجرة **`exceljs@4.4.0`** (مُضافة في 006D). **`pdfkit`** ليس ضمن تقرير الإنتاج.

## ملخص الثمانية findings

| # | الحزمة | الخطورة | الاستشهاد | التعرّض في مِرباح | الإصلاح الموصى به |
|---|--------|---------|-----------|-------------------|-------------------|
| 1 | **exceljs** | عالية (تجميعية) | تبعية مباشرة | تصدير تقارير XLSX إداري | ترقية/تجاوز تبعيات (006D-B) — لا رجوع لـ 1.7.0 |
| 2 | **unzipper** ≤0.12.4 | **عالية** | [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464) Zip Slip | منخفض–متوسط: لا استيراد XLSX من المستخدم؛ القراءة للملفات المُولَّدة ذاتيًا والاختبارات | override ≥0.12.5 + اختبار |
| 3 | **uuid** <11.1.1 | متوسطة | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | منخفض–متوسط عبر exceljs داخليًا | override ≥11.1.1 + اختبار |
| 4 | **glob** ≤14.0.5 | متوسطة | [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | منخفض: مسار `cwd` بأقواس — نادر في النشر | override glob آمن + اختبار |
| 5 | **archiver** | متوسطة | عبر glob/zip-stream | منخفض: كتابة XLSX | يُعالج مع تحديث شجرة exceljs |
| 6 | **archiver-utils** | متوسطة | عبر glob | منخفض | نفس (5) |
| 7 | **zip-stream** | متوسطة | عبر archiver-utils | منخفض | نفس (5) |
| 8 | **rimraf** | متوسطة | عبر glob ← fstream ← unzipper | منخفض: لا مسار تنفيذ مباشر | يُعالج مع unzipper/glob |

## الأدلة

- `02_PRODUCTION_AUDIT_RAW.json` · `03_FULL_AUDIT_RAW.json`
- `04_DEPENDENCY_PATHS.md` · `05_VULNERABILITY_REACHABILITY_MATRIX.md`
- كود الإنتاج: `server/admin/reports/reportGenerators.ts` فقط لـ exceljs/pdfkit

**التوقف هنا — بانتظار موافقة قبل أي تغيير تبعيات (006D-B).**