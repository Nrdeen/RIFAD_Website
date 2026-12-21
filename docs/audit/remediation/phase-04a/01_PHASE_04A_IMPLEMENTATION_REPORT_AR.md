# المرحلة 04A — تقرير التنفيذ (MIRBAH-005A)

التاريخ: الخميس 17 ديسمبر 2026 (أوروبا/إسطنبول).  
المسار: `C:\Users\nrdan\Desktop\saudiproje-main`.  
**النطاق:** تراجع عن بوابات 50%/85% غير المصرّح بها في Phase 04 — **ليس** Phase 05.

## 1) ملخص تنفيذي

تمت إزالة رفض `sale_amount_below_floor` والمراجعة الإلزامية عند 85%، مع الإبقاء على SEC-COM-01/02، التحقق من المبالغ الموجبة، اتساق السومة، والعمولة 1% من الخادم. إشارات الانحراف أصبحت `reviewNote` اختيارية دون تغيير الحالة إلى `pending_review`.

## 2) حزمة الرجوع

`docs/audit/remediation/phase-04a/rollback-pre-edit/` + `05_PHASE_04A_CHANGELOG_AND_ROLLBACK.md`.

## 3) جدول إعفاء ترويجي (حقيقة الكود)

| الأولوية | الشرط | النتيجة |
| --- | --- | --- |
| 1 | `promoEnabled=false` | عمولة 1% |
| 2 | داخل 30 يوماً من التسجيل | إعفاء كل مبيعات المنصة (`promo_days`) |
| 3 | بعد المدة وباقي من أول بيعتين | إعفاء (`promo_free_listings`) |
| 4 | غير ذلك | 1% |

**قرار عمل:** OR بأولوية الأيام — النص في `site-customization.ts` محدّث ليطابق ذلك.

## 4) Phase 04 مقابل 04A (مبلغ البيع)

| السلوك | Phase 04 | Phase 04A |
| --- | --- | --- |
| &lt;50% مرجع | رفض 400 | مسموح + إشارة إدارية |
| &lt;85% مرجع | `pending_review` | `pending_payment` + ملاحظة اختيارية |
| سومة مقبولة + بيع خارج المنصة | رفض | رفض (بدون تغيير) |

## 5) SEC-COM-01

منع البائع من `PATCH` إلى `Sold` — 409 — JSON وPostgres عبر `assertSaleStatusNotSetViaOwnerPatch`.

## 6) SEC-COM-02

قناة البيع مع سومة مقبولة؛ مبلغ صالح موجب؛ لا بوابة 50%.

## 7) اختبارات

53 مسجّلة (49 Phase 04 محفوظة + 4 تغطية). مع PG: 53/53، 0 skip. بدون PG: 51 pass، 2 skip (متوقع).

## 8) Playwright

تدفقات بائع/مشرف/أمن — سطح مكتب وجوال — لقطات تحت `phase-04a/screenshots/`.

## 9) سلامة البيانات

`08_PHASE_04A_DATA_INTEGRITY_MANIFEST.json` — `store.json` دون تغيير، بصمة `.env` دون كشف أسرار.

## 10) تدريب 03C

`run-phase03c-rehearsal.mjs` — **PASS** (`phase04a-rehearsal-regression.json`).

## 11) تزامن PG

SEC-RATE-01 مثيلان على مخزن Postgres مشترك — PASS مع harness.

## 12) بيع جزئي وإدارة

اختبارات HTTP: كمية متبقية، `isPartialSale`, RBAC `/admin/commissions`.

## 13) قيود التذكرة

لا commit / push / deploy.

## 14) مخاطر متبقية

انظر `06_PHASE_04A_REMAINING_RISKS_AR.md`.

## 15) تدريب ترحيل

انظر `07_PHASE_04A_MIGRATION_REHEARSAL_AR.md`.

## 16) الخلاصة النهائية

| المحور | الحكم |
| --- | --- |
| تراجع 50%/85% وإشارة إدارية اختيارية | **PASS** |
| SEC-COM-01/02 + عمولة 1% + عرض ترويجي | **PASS** |
| اختبارات JSON + PG (0 skip مع harness) | **PASS** |
| Playwright مالي | **PASS** |
| تدريب 03C | **PASS** |

**حكم المرحلة 04A الإجمالي:** **PASS** — استيفاء معايير القبول لهذه التذكرة.