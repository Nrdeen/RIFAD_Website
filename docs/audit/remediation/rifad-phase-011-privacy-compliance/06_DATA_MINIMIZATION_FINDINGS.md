# Data minimization findings

1. **Crawler HTML** — public listing fields only; no seller phone (enforced via public listing view).
2. **Share URLs** — now `/listings/:id` (no query `?listing=` leakage in analytics).
3. **Privacy export** — excludes password hashes, sessions, CSRF (`server/privacy/export.ts`).
4. **AI** — customer assistant must not expose other users' PII (existing tests).
5. **Recommendation:** Retention TTL for draft media already configured (`unboundMediaTtlMs`).