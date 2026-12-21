# 13 — Owner decisions (approval gate)

| ID | Decision | Options / notes |
|----|----------|-----------------|
| OD-01 | **B2 acceptance sign-off** | Accept **QUALIFIED PASS** (`01`) or require formal rubric re-score |
| OD-02 | **Hosting tier** | A / B / C (`03`) |
| OD-03 | **Cloud region** | Latency to KSA users, data residency |
| OD-04 | **Domain & brand URL** | Production `APP_URL` |
| OD-05 | **Postgres provider** | Managed service vs self-hosted |
| OD-06 | **Media storage** | Local vs S3/R2 from day one |
| OD-07 | **Email provider** | SMTP/API; domain SPF/DKIM |
| OD-08 | **SMS/OTP vendor** | Required if phone login without app-only OTP |
| OD-09 | **OAuth providers** | Google / Facebook enablement |
| OD-10 | **Gemini policy** | Confirm free-tier-only; cap STT/TTS |
| OD-11 | **Commercial deployment** | Scorecard keeps `commercialDeploymentApproval: false` |
| OD-12 | **RIFAD-016 implementation** | Explicit go after this planning pack |