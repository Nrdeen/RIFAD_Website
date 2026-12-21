# Changed files & rollback

| Area | Files |
|------|--------|
| Server SEO | `server/seo/*`, `server.ts` |
| Client SEO | `src/lib/seo-head.ts`, `src/components/SeoRouteHead.tsx`, `src/App.tsx` |
| Tests | `tests/unit/seo-*.ts`, `tests/integration/seo-routes.test.ts` |

**Rollback:** Remove `registerSeoRoutes`, delete `server/seo`, revert App.tsx skip/main/SeoRouteHead, remove client seo modules.

No commit in this ticket.