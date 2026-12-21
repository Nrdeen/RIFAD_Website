# Production security verification (code review)

| Control | Implementation |
|---------|----------------|
| HTTPS cookies | `cookieSecure` when production |
| CSRF | `mutationGuard` + `X-CSRF-Token` session-bound |
| CORS / Origin | `checkMutationOrigin` on mutations |
| CSP / headers | `securityHeaders` in auth middleware |
| Rate limits | `RateLimiter` + shared `RateLimitStore` |
| Body size | `INPUT_LIMITS.jsonBodyLimit` |
| Private files | Static guard / path deny lists in server |
| PG least privilege | App role without CREATEDB; enterprise tables app-owned |
| Startup fail-closed | `assertProductionConfig`, missing migrations error |
| Admin RBAC | `createAdminRbacMiddleware` deny-by-default |

Not executed against live production host in this phase.