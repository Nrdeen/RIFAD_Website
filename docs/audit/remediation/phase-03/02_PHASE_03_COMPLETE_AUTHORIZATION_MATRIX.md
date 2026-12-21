# Phase 03 — مصفوفة التفويض (محدّثة)

> ترث مسارات 02B؛ الإضافات هنا تخص مخازن البيانات المنقسمة و`/ready`.

| المسار | مصادقة | ملاحظة Phase 03 |
| --- | --- | --- |
| `POST /api/v1/contact` | عام + Origin/CSRF | يكتب عبر `inquiryStore` (JSON/PG) |
| `POST /api/v1/service-requests` | عام + rate limit | نفس المخزن |
| `POST /api/v1/newsletter` | عام + rate limit | `newsletterStore` |
| `GET/PATCH /api/v1/admin/inquiries` | `requireAdmin` | قراءة/تحديث من المخزن المجزّأ |
| `GET /api/v1/ready` | عام | يعيد `splitDataBackend`, `rateLimitBackend` |
| `POST /api/v1/admin/security/session-incident` | admin + execute مقيد | أهداف `usr_synth_*`/`usr_test_*` فقط؛ execute **معطّل في prod** |

للمصفوفة الكاملة لبقية مسارات السوق والذكاء والوسائط راجع:  
`../phase-02b/02_PHASE_02B_COMPLETE_AUTHORIZATION_MATRIX.md` (لم تُكسر مسارات السوق).