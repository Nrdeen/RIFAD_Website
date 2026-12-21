# Admin access & privacy

- `requireAdmin` on all `/api/v1/admin/*`; audit logs for sensitive actions.
- `X-Robots-Tag: noindex` on admin API responses (010).
- Admin sees user PII for moderation — role-based, logged.
- No bulk export of all users without separate owner policy.