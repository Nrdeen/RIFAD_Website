# Original 006C → 006C-A coverage matrix

| Req | 006C baseline | 006C-A completion | Evidence |
|-----|---------------|-------------------|----------|
| Dual assistant preserved | PASS | PASS | Public `/api/v1/ai` untouched |
| Admin `/api/v1/admin/ai/*` | status/brief/chat | + analytics, conversations CRUD | `21_API_ROUTES.md`, `adminRoutes.ts` |
| Deterministic Riyadh analytics | overview wrapper | Domains **A–I**, metric states, periods | `04_ANALYTICS_DOMAINS_A_I.md`, `05_METRIC_CATALOG.json` |
| 5 read-only tools | PASS | PASS (+ period arg on dashboard tool) | `adminTools.ts` |
| Executive brief | v1 (4 bullets) | **v2 (13 sections)** | `09_EXECUTIVE_BRIEF_V2.md` |
| Admin UI command center | chat + brief | period, KPIs, chart, history, reopen | `10_ADMIN_UI_COMPLETION.md` |
| Conversation scope | body history only | JSON file `admin-ai-conversations.json`, isolated per admin | `11_CONVERSATION_PERSISTENCE_AUDIT.md` |
| PG migration | none in 006C | **deferred** (doc + approval gate) | `11_*` |
| Eval ≥200 | 210 | **215** (210 + 5) | `13_AI_EVALUATION_CASE_RESULTS.json` |
| JSON/PG parity | overview/audit/commissions | + financial fixture reconciliation | `07_*`, `08_*` |
| Security / mock transport | PASS | extended endpoint tests | `12_SECURITY_AND_ADAPTER.md` |
| Browser matrix | customer ref 06B-A | **6×2×2** (customer+admin) | `15_BROWSER_MATRIX_RESULTS.json` |
| 006D reporting | N/A | contract doc only | `16_PHASE_006D_REPORTING_CONTRACT.md` |
| 006D/006E code | NOT STARTED | NOT STARTED | — |
| Real Gemini | NOT TESTED | NOT TESTED | mock transport only |