# Production readiness checklist

## Engineering complete (local evidence)
- [x] 248 automated tests (PG + JSON)
- [x] Enterprise PG store + migration 0016
- [x] Admin RBAC middleware
- [x] SEC-AI-01 atomic quotas
- [x] 012A DR rehearsal documented
- [x] Typecheck, lint (warnings only), build, prod audit clean

## Owner / hosting / legal (not done here)
- [ ] Production TLS + domain + `APP_URL`
- [ ] Real Gemini billing + Gate B2 owner approval
- [ ] `khaled.admin` enterprise activation (`07_OWNER_KHALED_ACTIVATION_PLAN.md` in 013B)
- [ ] Visual/account UI integration (frozen)
- [ ] Legal/compliance sign-off for production data

## Do not start
- RIFAD-015 (out of scope)