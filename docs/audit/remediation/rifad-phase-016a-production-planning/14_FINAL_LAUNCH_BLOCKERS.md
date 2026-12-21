# 14 — Final launch blockers

**Count: 14** (all require owner/ops action; no code changes in 016a).

| # | Blocker | Severity |
|---|---------|----------|
| B-01 | Owner **OD-01** B2 qualified acceptance vs full rubric attestation | High |
| B-02 | Production **hosting + Postgres** not provisioned (`05`, `03-B`) | High |
| B-03 | **HTTPS domain** + `APP_URL` / `ALLOWED_ORIGINS` not configured (`04`) | High |
| B-04 | **`SESSION_SECRET`** and secrets management not deployed (`10`) | High |
| B-05 | **Email transport** + DNS (SPF/DKIM) for newsletter (`06`) | High |
| B-06 | **SMS provider** for production OTP if required (`07`) | Medium–High |
| B-07 | **OAuth app** registration for prod callbacks (`08`) | Medium |
| B-08 | **Media object storage** decision for prod scale (`02`, `05`) | Medium |
| B-09 | **Backup/restore** drill not executed (`11`) | High |
| B-10 | **Monitoring/alerting** beyond in-app admin monitoring | Medium |
| B-11 | Stale B2 verdict docs **`17`/`18`** not updated post-72/72 | Low (governance) |
| B-12 | **Commercial deployment** flag intentionally false | Policy |
| B-13 | **RIFAD-016** infra implementation explicitly out of scope until approved | Process |
| B-14 | Newsletter **production-volume** send test not evidenced | Medium |