# Protected functionality (must not regress in 006I)

From original `saudiproje-main` — design merge **must preserve**:

1. **Auth / RBAC** — `requireAdmin`, CSRF on mutations, session isolation.
2. **API contracts** — `src/lib/api.ts` admin methods (reports, monitoring, decision, AI, commissions).
3. **006D–E** — report job storage, PDF/XLSX/CSV, schedule worker, confirmation flags.
4. **006F** — monitoring alerts engine, routes `/api/v1/admin/monitoring/*`.
5. **006G** — decision scenarios/metrics `/api/v1/admin/decision/*`.
6. **006H A1/A2** — admin Gemini transport, `AI_ADMIN_MODEL`, outbound guard (server).
7. **Financial** — commission computation, mark-sold, admin approval flows.
8. **Postgres/JSON** dual backend stores — design preview does not replace persistence.

Design export is **visual + navigation** only until explicitly wired.