# MIRBAH-006D-B — ملخص المنسّق

**الحكم:** **PASS** — إنتاج `npm audit --omit=dev` = **0** (كانت **8**: 2 عالية + 6 متوسطة تحت شجرة `exceljs@4.4.0`).

## ما تم

- **تجاوزات npm مُتحقَّقة:** `unzipper@0.12.5`، `uuid@11.1.1`، `glob@14.0.9`، `rimraf@5.0.10` في `package.json` (مع القفل المحدَّث).
- **بدون** استعادة `xlsx`، **بدون** تغيير `pdfkit`، **بدون** خفض `exceljs` إلى 1.7.0.

## التحقق

| البوابة | النتيجة |
|---------|---------|
| `npm test` (PG17) | **143/143** (كان 140 + 3 اختبارات `phase06db`) |
| `lint:typecheck` | exit 0 |
| `build` | exit 0 |
| Playwright تقارير/إدارة | **24/24** |
| عينات XLSX (8 أنواع × ar/en) | تطابق **checksum** و**1100 SAR**؛ اختلاف SHA ثنائي متوقع (بيانات ZIP داخلية) |
| `npm ci --omit=dev` معزول | **0** ثغرات إنتاج |

## الثغرات الثمانية (PRE) — الحالة

1. exceljs (تجميعية عالية) → **مُغلقة** بتجاوز التبعيات  
2. unzipper عالية → **0.12.5**  
3. uuid متوسطة → **11.1.1**  
4. glob متوسطة → **14.0.9**  
5–8. archiver / archiver-utils / zip-stream / rimraf → **لم تعد تظهر** في تدقيق الإنتاج  

## خارج النطاق (صادق)

- **`npm audit` كامل:** 4 متوسطة في **dev** (`drizzle-kit` → `esbuild` قديم) — لا تُثبَّت في `--omit=dev`.

## قيود

- **REAL GEMINI NOT TESTED**
- **006E NOT STARTED**
- **الموافقة البصرية للواجهة لا تزال معلّقة** (لا تغيير CSS في 006D-B)

التفاصيل: `17_VERIFICATION_RESULTS.json` · المسار: `docs/audit/remediation/phase-06d-b-dependency-security-remediation/`