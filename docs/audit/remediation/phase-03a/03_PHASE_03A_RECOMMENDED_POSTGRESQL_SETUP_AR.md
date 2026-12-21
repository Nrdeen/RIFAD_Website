# المرحلة 03A — إعداد PostgreSQL المعزول الموصى به

**التذكرة:** MIRBAH-004A — **تخطيط فقط** (لا تنفيذ في هذه المرحلة).

## مقارنة الخيارات

| الخيار | الملاءمة لهذه الآلة | العزل | مخاطر |
| --- | --- | --- | --- |
| **A — embedded-postgres (npm)** | **عالية** — الحزمة موجودة | مجموعة بيانات في مسار مؤقت، منفذ قابل للتخصيص | `dev-postgres.ts` الحالي يلمس `.env` و5432 — **لا يُستخدم كما هو** |
| **B — PostgreSQL 17 Windows (خدمة)** | **متوسطة** — مثبت، متوقف | جيد إذا DB/منفذ/دور منفصل | تشغيل الخدمة على 5432 يتعارض مع embedded؛ يحتاج منفذ بديل |
| **C — Docker** | **منخفضة** — غير متوفر | — | غير قابل حالياً |
| **D — تثبيت لاحق** | احتياطي | — | يؤخر الاختبارات |

## التوصية: **A مع غلاف معزول** (وليس `npm run db:up` الافتراضي)

**لماذا:** لا Docker؛ `embedded-postgres` موجود؛ لا حاجة لتشغيل خدمة النظام؛ يمكن وضع `DATA_DIR` للمجموعة خارج `data/` الحي واستخدام منفذ غير 5432.

**بديل مقبول:** **B** على المنفذ `5433` مع قاعدة `mirbah_pg_rehearsal_<random>` ودور غير `postgres` إن أمكن — بعد الموافقة وتشغيل الخدمة يدوياً.

## معلمات البيئة المعزولة (لا تمس `.env` الجذر)

اقترح ملفاً جديداً فقط، مثلاً:

`C:\Users\nrdan\Desktop\saudiproje-main\.env.pg-isolated.local` (أو تحت `%TEMP%\mirbah-pg-test\env`)

| متغير | قيمة مقترحة (مثال تخطيطي) |
| --- | --- |
| `STORAGE_BACKEND` | `postgres` |
| `RATE_LIMIT_BACKEND` | `postgres` |
| `PGHOST` | `127.0.0.1` |
| `PGPORT` | `5433` (أو منفذ حر يُختار قبل التشغيل) |
| `PGDATABASE` | `mirbah_rehearsal_<suffix>` |
| `PGUSER` | `mirbah_reh_<suffix>` |
| `PGPASSWORD` | `<عشوائي 32+ بايت — يُولَّد في المرحلة التالية، لا يُسجَّل في التقارير>` |
| `DATABASE_URL` | يُبنى من القيم أعلاه |
| `PG_SSL_MODE` | `disable` |
| `DATA_DIR` | مسار مؤقت لبيانات **JSON للاختبار فقط** إذا لزم خادم هجين — **ليس** `...\data` الحي |

**بادئة المستخدم/القاعدة:** استخدم لاحقة عشوائية قصيرة لتجنب التصادم مع `souqalghanam` في `dev-postgres.ts`.

## أوامر مقترحة للمرحلة التالية فقط (لا تُنفَّذ في 03A)

### 1) إنشاء مسار مؤقت وكلمة مرور (PowerShell — مثال)

```powershell
$TestRoot = Join-Path $env:TEMP "mirbah-pg-$([guid]::NewGuid().ToString('N').Substring(0,8))"
New-Item -ItemType Directory -Path $TestRoot | Out-Null
# اكتب .env.pg-isolated.local هنا دون لمس .env الأصلي
```

### 2) تشغيل مجموعة embedded على منفذ غير 5432 (سكربت مخصص مستقبلي أو one-liner tsx)

```text
# المرحلة التالية: سكربت غلاف جديد (مقترح) scripts/dev-postgres-isolated.ts
# يمرّر: databaseDir=$TestRoot\pgdata, port=5433, database/user فريدان
# ولا يستدعي writeEnv() على .env الجذر
```

### 3) تطبيق migrations على القاعدة المعزولة فقط

```text
# dotenv -e .env.pg-isolated.local -- npx tsx scripts/run-drizzle-migrate.ts --apply
```

(أداة تحميل env حسب ما يتوفر — المهم **عدم** تحميل `.env` الحي.)

### 4) ترحيل تركيبي فقط

```text
# نسخة تركيبية من store.json خارج data/ الحي
# npx tsx scripts/migrate-json-to-pg.ts --dry-run --json-path <SYNTHETIC_PATH>
```

## التعايش مع خدمة PostgreSQL 17

- إذا بقيت الخدمة **Stopped**: embedded على 5433 آمن.
- إذا شُغِّلت الخدمة على **5432**: لا تشغّل `dev-postgres.ts` الافتراضي (5432 ثابت).
- أضف `C:\Program Files\PostgreSQL\17\bin` للجلسة فقط عند الحاجة إلى `pg_dump`/`psql` اليدوي.

## ما لا يُنصح به

- `npm run db:up` دون تعديل الغلاف (يكتب `.env` و`data/postgres`).
- الاتصال بقاعدة `souqalghanam` على تثبيت النظام دون عزل.
- Docker على هذه الآلة حتى يُثبَّت Docker Desktop (خارج نطاق 03A).

## قرار المرحلة 04

بعد موافقتكم: تنفيذ الغلاف المعزول → `--apply` migrations → `--dry-run` ترحيل تركيبي → `verify-pg-migration` → `phase3-postgres.test.ts` مع env المعزول.