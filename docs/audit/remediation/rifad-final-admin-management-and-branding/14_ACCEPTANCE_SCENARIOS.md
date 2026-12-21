# 14 — Acceptance scenarios (§25 summary)

Synthetic accounts from isolated harness / demo admin on `:3002`.

| # | Scenario | Expect |
|---|---|---|
| 1 | Collapse sidebar desktop | One toggle below logo |
| 2 | Expand sidebar | Full footer logo + toggle |
| 3 | RTL admin nav | Drawer side correct |
| 4 | Open `/admin/admin-access` super_admin | Hub loads |
| 5 | `GET /enterprise/me` | 200 + role |
| 6 | read_only GET staff | 200 |
| 7 | read_only POST staff | 403 |
| 8 | Roles list | 10 templates |
| 9 | Permission matrix | Renders |
| 10 | Sessions list | Masked ids |
| 11 | Revoke all sessions | 403 without perm |
| 12 | Audit tab | Events list |
| 13 | owner_protected patch role | 403 |
| 14 | CMS /cms/me super_admin | cms publish |
| 15 | Newsletter overview | 200 stable |
| 16 | Primary CTA color | Brown not legacy green |
| 17 | Success KPI | Still `--admin-pos` green |
| 18 | Background canvas | `#F7F8F6` unchanged |
| 19 | Dark mode toggle | Accents gold-brown |
| 20 | Mobile admin drawer | Close X only in header row |

Evidence: API integration suites + Playwright newsletter script + manual spot-check §26.