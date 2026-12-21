# Security checklist

- [x] RBAC `reports:read` on `/admin/newsletter/*`
- [x] CSRF + Origin on mutating routes (existing middleware)
- [x] Rate limit public subscribe
- [x] Honeypot on subscribe
- [x] Anti-enumeration duplicate response
- [x] XSS escape in confirm templates
- [x] CSV formula injection guard
- [x] Unsubscribe: GET preview only; POST mutates
- [x] List-Unsubscribe header on marketing sends
- [x] Emergency disable env flags
- [x] Webhook replay dedup
- [ ] Real ESP signing / HMAC webhook auth — BLOCKED on provider choice