# 03 — Integration method

## Copy rules

1. Bulk sync Tasmem4 `src/` → prod `src/`, **skip** `lib/api.ts` only.
2. Copy `index.html`, `public/theme-init.js`, `public/site.webmanifest`, `public/sw.js`, and missing `public/assets/**` (banners, reversed logos, aistudio art).
3. Robocopy-sync `src/assets` from Tasmem4.
4. **Do not** copy `preview/` or Vite mock plugins.

## Post-copy repairs

| Issue | Fix |
|-------|-----|
| Missing `inner_banner_dark_*.jpg` | Copied from Tasmem4 `src/assets/images` |
| Test contract: unified inner header | `InnerPageBanner` uses `bg-[var(--color-surface-warm)] dark:bg-[#17110C]`; `site-search.test.ts` updated to assert centralized banner + `InnerPageBanner` consumers |
| 016B IntlPhone contract | Restored `font-mono` ISO code on trigger; mobile sheet title `Country code` / `رمز الدولة` while keeping Tasmem4 styling |

## Logic preservation

- API routes, PostgreSQL/JSON storage, sessions, E.164, MFA/RBAC, rate limits, Gemini gates, commissions, WebSocket messaging, uploads — **server tree untouched**.
- UI wired to existing hooks and `src/lib/api.ts` client.