# المرحلة 03A — اكتشاف بيئة ويندوز (قراءة فقط)

**التذكرة:** MIRBAH-004A  
**المسار:** `C:\Users\nrdan\Desktop\saudiproje-main`  
**التاريخ:** الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول)  
**النطاق:** اكتشاف وتخطيط فقط — لم يُشغَّل PG ولا Docker ولا أي سكربت ترحيل.

## ملخص الحالة

| المكوّن | الحالة |
| --- | --- |
| PostgreSQL محلي (خدمة/منفذ) | **UNAVAILABLE** للاستخدام الفوري (الخدمة متوقفة؛ لا مستمع على 5432) |
| أدوات PG في PATH | **UNAVAILABLE** |
| ثنائيات PG 17 على القرص | **AVAILABLE** (خارج PATH) |
| Docker | **UNAVAILABLE** (لا CLI) |
| WSL | **UNAVAILABLE** (غير مثبت) |
| المنفذ 3002 | **AVAILABLE** (غير مشغول وقت الفحص) |
| `embedded-postgres` (npm) | **AVAILABLE** في `node_modules` |
| مجلد `data/postgres` للمشروع | **MISSING** (لم يُشغَّل `db:up` بعد) |

## 2) اكتشاف ويندوز (AVAILABLE / UNAVAILABLE / UNKNOWN)

### نظام التشغيل

| البند | الحالة | دليل |
| --- | --- | --- |
| Windows 11 Pro 64-bit | **AVAILABLE** | Build `26300`، الإصدار `10.0.26300` |

### مساحة القرص

| القرص | متاح | إجمالي |
| --- | ---: | ---: |
| C: | ~29.6 GB | ~238.9 GB |
| D: | ~124.9 GB | ~236.2 GB |
| E: | ~957.5 GB | ~1863.0 GB |

كافٍ لمجلد بيانات PG معزول مؤقت (عدة GB) دون ضغط على C: إن وُضع تحت `%TEMP%` أو `D:\`.

### مجلدات PostgreSQL النظامية

| المسار | الحالة |
| --- | --- |
| `C:\Program Files\PostgreSQL` | **AVAILABLE** (إصدار فرعي `17`) |
| `C:\Program Files (x86)\PostgreSQL` | **UNAVAILABLE** |

### الخدمات

| الخدمة | الحالة |
| --- | --- |
| `postgresql-x64-17` | **AVAILABLE** لكن **Stopped** |

تشغيل الخدمة أو `pg_ctl` يُؤجَّل إلى مرحلة لاحقة بعد الموافقة (ليست جزءاً من 03A).

### أدوات سطر الأوامر (PATH)

| الأداة | في PATH | على القرص (PG 17) |
| --- | --- | --- |
| `psql` | UNAVAILABLE | AVAILABLE |
| `pg_ctl` | UNAVAILABLE | AVAILABLE |
| `initdb` | UNAVAILABLE | AVAILABLE |
| `pg_dump` | UNAVAILABLE | AVAILABLE |
| `pg_restore` | UNAVAILABLE | AVAILABLE |

**توصية تخطيطية:** إن اُختير PG الأصلي في المرحلة التالية، إما إضافة `C:\Program Files\PostgreSQL\17\bin` مؤقتاً لجلسة الاختبار فقط، أو استدعاء المسار الكامل دون تعديل PATH الدائم.

### Docker Desktop / المحرك

| البند | الحالة |
| --- | --- |
| أمر `docker` | **UNAVAILABLE** |
| محرك حاويات | **UNAVAILABLE** على هذه الآلة |

سكربتات `oci-backup.sh` / `oci-restore.sh` **غير قابلة للتدريب محلياً** بدون Docker.

### WSL

| البند | الحالة |
| --- | --- |
| `wsl.exe` | موجود لكن **UNAVAILABLE** — رسالة النظام: Subsystem for Linux غير مثبت |

### عمليات PostgreSQL

لا عمليات باسم `postgres` وقت الفحص (**AVAILABLE** = لا تعارض عملية).

### المنافذ 5432 و 3002

| المنفذ | مستمع (LISTEN) وقت الفحص |
| --- | --- |
| 5432 | لا (**AVAILABLE**) |
| 3002 | لا (**AVAILABLE**) |

ملاحظة: توثيق سابق ذكر تعارضات 3002 عند تشغيل `npm run dev`؛ الوضع الحالي للفحص خالٍ من المستمعين.

### ثنائيات/بيانات PG داخل المشروع

| المسار | الحالة |
| --- | --- |
| `node_modules\embedded-postgres` | **EXISTS** |
| `data\` (JSON حي) | **EXISTS** |
| `data\postgres` (مجموعة embedded) | **MISSING** |

### UNKNOWN

| البند | السبب |
| --- | --- |
| كلمة مرور دور `postgres` في التثبيت النظامي | لم يُفحص — لا أوامر اتصال في هذا التقرير |
| إعدادات جدار الحماية لـ 5432/3002 | لم يُختبر bind خارج loopback |

## مخاطر بيئية للمرحلة التالية

1. `scripts/dev-postgres.ts` يكتب **`.env` الجذر** ويستخدم المنفذ **5432** و`data/postgres` — **غير متوافق** مع قيود «عدم لمس `.env` الأصلي» في 03A؛ يحتاج غلافاً معزولاً أو بديل إعداد.
2. خدمة PG 17 المتوقفة قد تتعارض مع embedded على 5432 إذا شُغِّلت معاً — يُفضَّل منفذ بديل (مثلاً 5433+) لبيئة الاختبار.

## المراجع

- مسار المشروع: `C:\Users\nrdan\Desktop\saudiproje-main`
- تقارير سابقة (لم تُستبدل): `docs\audit\remediation\phase-03\`