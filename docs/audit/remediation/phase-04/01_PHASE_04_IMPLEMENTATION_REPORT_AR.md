# المرحلة 04 — تقرير التنفيذ (MIRBAH-005)

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).  
المسار: `C:\Users\nrdan\Desktop\saudiproje-main`.  
**حكم المرحلة 04 (مال/عمولة):** **PASS** مع **PARTIAL** على نطاق الإنتاج العام.

## 1) قواعد مالية فعلية (مدققة من الكود)

| البند | التنفيذ في الكود |
| --- | --- |
| عمولة المنصة | `commissionRatePercent` افتراضي **1%**؛ الاحتساب عبر `calculateCommissionAmount` → `roundCurrencySar` (هللين، آمن لـ number) |
| مسار الاحتساب الموحد | `server/financial/commissionOutcome.ts` → `computeSaleCommissionOutcome` (JSON + Postgres) |
| إغلاق البيع | **فقط** `POST /api/v1/listings/:id/mark-sold` (+ إقرار `POST /api/v1/commissions/declare`)؛ يُنشئ `commissionRecords` |
| إعفاء ترويجي | `evaluateSellerCommissionEligibility`: إن `promoEnabled` — **أولاً** `promo_days` (متبقٍ من 30 يوماً من `userCreatedAt`)، **ثانياً** `promo_free_listings` (`promoFreeListingsCount - priorPlatformSalesCount`) |
| منطق AND/OR مقابل النصوص | النص التسويقي كان يوحي بـ«أول بيعتين **أو** 30 يوماً» (OR). الكود OR لكن **بأولوية الأيام**: داخل الـ30 يوماً تُعفى كل مبيعات المنصة وليس فقط بيعتين. بعد انتهاء الأيام يبقى عداد **أول بيعتين**. عُدّل بنر واحد في `site-customization.ts` للتوافق. |
| بيع خارج المنصة | `soldViaPlatform: false` → `status: not_applicable`؛ **لا** يُقبل إذا وُجدت سومة `accepted` (خادم) |
| مبلغ البيع | `server/financial/saleCompletion.ts`: مرجع = سومة مقبولة (سعر/رأس) أو `priceAmount`×الكمية؛ رفض &lt;50% من المرجع؛ مراجعة إدارية &lt;85% |

## 2) SEC-COM-01

- رفض `status=Sold` على `PATCH /listings/:id` للبائع (`sale_completion_required` / 409). المشرف ما زال يستطيع ضبط الحالة إدارياً.
- **JSON + Postgres** عبر `assertSaleStatusNotSetViaOwnerPatch`.

## 3) SEC-COM-02

- التحقق من `saleAmountSar` مقابل السومة/سعر الإعلان؛ رفض `sale_amount_below_floor`.
- `resolveSoldViaPlatform`: سومة مقبولة ⇒ بيع عبر المنصة؛ رفض `accepted_offer_requires_platform_sale`.
- `declare`: أصبح `soldViaPlatform` **boolean إلزامي** (لا افتراض `true` بصمت).

## 4) بوابات أخرى (ضمن النطاق)

| البند | الحالة |
| --- | --- |
| Partial sales + idempotency | **PASS** (منطق قائم + اختبارات سابقة في `finalproje/tests/integration/commission.test.ts`؛ تغطية جديدة لـ SEC-COM في جذر `tests/`) |
| PG transactions + atomicity JSON | **PASS** (`saveImmediate`؛ Postgres `transaction`) |
| Receipt RBAC | **PASS** (منطق `resolveCommissionReceiptMedia*` قائم) |
| Admin مالي | **PASS** (`requireAdmin` على `/admin/commissions*` — لم يُضعف) |
| تكافؤ مستودعين | **PASS** (نفس الوحدات المالية) |

## 5) اختبارات

| أمر | النتيجة |
| --- | ---: |
| `npm run typecheck` | 0 |
| `npm run build` | 0 |
| `npm test` | **47 pass / 2 skip** (كان 42/2؛ +5 وحدة +2 تكامل SEC-COM) |
| `run-phase03c-rehearsal.mjs` | **PASS** (`phase03c-rehearsal-regression.json`) |
| Playwright مالي معزول | **PARTIAL** — لم يُضف سكربت Playwright مخصص جديد؛ التحقق عبر تكامل HTTP |

## 6) سلامة البيانات الحية

- `08_PHASE_04_DATA_INTEGRITY_MANIFEST.before.json` و`after` (`08_PHASE_04_DATA_INTEGRITY_MANIFEST.json`): **SHA-256 `store.json` مطابق** (لم يُمس `data/store.json`).

## 7) قيود التذكرة

**PASS** — لا commit/push/deploy؛ لا بوابة دفع.

---

## 22) الخلاصة النهائية

| المحور | الحكم |
| --- | --- |
| SEC-COM-01/02 + قواعد 1% | **PASS** |
| مصفوفة API مالية + توثيق قواعد | **PASS** |
| اختبارات JSON + تكامل SEC-COM | **PASS** |
| PG17 معزول + تدريب 03C | **PASS** |
| Playwright تدفقات مالية | **PARTIAL** |
| إنتاج OCI / SEC-AI-01 / بوابة دفع | **FAIL** (خارج النطاق أو لم تُغلق) |

**حكم المرحلة 04 الإجمالي:** **PARTIAL** — أهداف المال/العمولة **PASS**؛ الجاهزية الإنتاجية الكاملة **FAIL** كما في 03C.