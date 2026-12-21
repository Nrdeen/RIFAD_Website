# Security & privacy incident playbook (draft)

1. **Detect** — monitoring alerts, user reports, audit anomalies.
2. **Triage** — classify (confidentiality / integrity / availability); assign incident lead.
3. **Contain** — revoke sessions (`session incident` tools if enabled), block IPs, disable compromised keys.
4. **Assess** — scope affected users/listings/messages; preserve audit logs.
5. **Notify** — per PDPL/CST timelines (**owner legal** defines thresholds).
6. **Recover** — restore from backup; rotate secrets.
7. **Review** — post-mortem; update `22` gaps.

Synthetic steps exercised in `19`.