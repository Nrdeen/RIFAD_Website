# SPA crawlability assessment

**Evidence:** Default HTML shell is thin; listing content renders client-side.

**Mitigations (no Next.js):**

1. Server crawler HTML for `/listings/:id` when bot UA or test header.
2. Dynamic meta + JSON-LD via `SeoRouteHead` for users and executing crawlers that run JS.
3. XML sitemap lists public static routes + published listing IDs.

**Limitation:** Non-listing deep routes rely on JS execution unless extended later.