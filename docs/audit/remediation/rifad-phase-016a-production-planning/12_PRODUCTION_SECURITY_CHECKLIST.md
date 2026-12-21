# 12 — Production security checklist

- [ ] `NODE_ENV=production`, `STORAGE_BACKEND=postgres`
- [ ] `SESSION_SECRET` ≥32 random bytes; not in git
- [ ] `APP_URL` + `ALLOWED_ORIGINS` HTTPS only
- [ ] Node binds `127.0.0.1`; TLS at reverse proxy
- [ ] `TRUST_PROXY` set correctly
- [ ] `DEMO_ACCOUNTS` unset / false
- [ ] `RATE_LIMIT_BACKEND=postgres` if multiple app instances
- [ ] PG credentials least-privilege user; SSL `require`+
- [ ] Media bucket private; signed URLs or authenticated proxy
- [ ] `GEMINI_API_KEY` server-only; outbound privacy gate enabled
- [ ] `AI_MODEL` / `AI_ADMIN_MODEL` pinned to approved free-tier SKU
- [ ] Admin MFA + RBAC enforced for marai admin routes
- [ ] CSRF on mutating routes (session middleware)
- [ ] Security headers / CSP review (frontend)
- [ ] Dependency audit (`npm audit`) in CI
- [ ] Log redaction verified (no API keys in logs)
- [ ] Backup encryption at rest
- [ ] Incident contact + `MIRBAH_PROVIDER_EMERGENCY_STOP` runbook