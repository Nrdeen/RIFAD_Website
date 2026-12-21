# 17 — Production logic verification

Integration boundary review (server + client), beyond Tasmem4 styling.

## Client

| Check | Result |
|-------|--------|
| `src/lib/api.ts` SHA256 | `4277DA3C79873E0CFB66413F137400A6EE0D311AE0B67A5BD3D629C39A5ED3C9` (unchanged vs rollback) |
| Mock / preview imports in `src/` | **None** |
| `InnerPageBanner` + `IntlPhoneField` contracts | Unit tests in `rifad-final-design-integration-closure.test.ts` |

## Server / security (unchanged by UI merge)

| Area | Evidence |
|------|----------|
| Sessions / CSRF / Origin | `server/auth/middleware.ts` — mutation guard; Playwright login patch uses loopback `Origin` + cookie |
| E.164 / phone policy | `server/auth/phone.ts` + `src/lib/phone-e164.ts`; 016B unit tests pass |
| PWA cache fail-closed | `public/sw.js` bypasses `/api/`, admin/marai, `/messages` — unit tests |
| RBAC / admin | Integration suite (`admin.test.ts`, security tests) — **289/289** pass |
| AI Gemini gates | Integration tests — production fail-closed without quota |

## Automated regression

```text
npm test  → 289 pass (includes 4 new closure unit tests)
```

No server route, repository, or `.env` changes in this integration closure turn.