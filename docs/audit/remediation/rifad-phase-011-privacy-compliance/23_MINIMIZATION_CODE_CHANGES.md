# Minimization code changes

| File | Change |
|------|--------|
| `src/lib/router.ts` | Share URL → `/listings/:id` |
| `server/seo/routes.ts` | Legacy 301 redirects; crawler unchanged guards |
| `server/privacy/*` | Export bundle exclusions; deletion worker flag |
| `server.ts` | `registerPrivacyRoutes` |