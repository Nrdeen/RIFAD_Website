# سياسة أدوات حادث الجلسات — 03B

## معاينة (dry-run)

- مسموحة عند `SESSION_INCIDENT_TOOLS=true` (افتراضي غير prod) لحسابات admin.
- لا تُعاد معرفات جلسات كاملة — refs قصيرة فقط.

## تنفيذ (إلغاء جلسات)

| شرط | مطلوب |
| --- | --- |
| بيئة الإنتاج HTTP | **مرفوض دائماً** (`prod_bulk_http_disabled`) |
| `SESSION_INCIDENT_ISOLATED` | `true` |
| `SESSION_INCIDENT_EXECUTE` | `true` |
| الهدف | معرف المستخدم موجود في `SESSION_INCIDENT_EXECUTE_USER_IDS` |
| بادئات `usr_synth_` / `usr_test_` | **لا امتياز** |

## CLI

- افتراضي: معاينة فقط.
- `--execute`: يتطلب `MIRBAH_SESSION_INCIDENT_ISOLATED=1` و`MIRBAH_BASE_URL` على loopback.

## بيانات حية

- **لم يُنفَّذ** revoke على جلسات الإنتاج في 03B.