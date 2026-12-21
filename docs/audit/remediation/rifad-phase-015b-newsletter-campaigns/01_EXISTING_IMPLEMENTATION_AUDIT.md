# Phase 1 — Existing implementation audit (pre-015B)

| Area | Before 015B | After 015B |
|------|-------------|------------|
| Homepage `HomeNewsletterSection` | UI + client validation; instant “success” | Same layout; consent checkbox; pending-confirm messaging |
| API `POST /api/v1/newsletter` | JSON/PG email PK; honeypot; rate limit; anti-dup 200 | Double opt-in; consent + policy version; fail-closed send |
| Persistence | `newsletter_subscribers` email/source/at only | Full subscriber lifecycle + campaigns store (PG migration 0017 + JSON `newsletter-campaign-store.json`) |
| Email | **None** | Mock transport only (`MARKETING_EMAIL_PROVIDER=mock`); real provider **BLOCKED** |
| Admin | None | Section `newsletter-campaigns` + `/api/v1/admin/newsletter/*` |
| Workers | None | Synchronous campaign send with idempotent delivery rows |
| Privacy/consent | None recorded | Consent events log; policy version `rifad-newsletter-2025-12` |

**Simulated prior behavior:** subscribe immediately returned success without confirmation email.