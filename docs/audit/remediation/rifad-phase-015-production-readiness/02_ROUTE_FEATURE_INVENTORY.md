# Route & feature inventory (A–K)

**Source:** `src/lib/router.ts`, `App.tsx`, account routes, admin shell.

| Group | Routes / surfaces | Automated signal |
|-------|-------------------|--------------------|
| A Marketplace | `/`, `/listings`, detail, breeds, breeders, pricing, services, tools | Browser matrix + axe public routes |
| B Auth | `/login`, `/register`, recovery UI | Axe + 266 auth tests |
| C UAC (11) | `/account/overview` … `/account/settings` | 014C axe UAC scans |
| D Transactions | offers/messages/halali flows in dashboard | Integration/unit suites |
| E Admin (15 sections) | `/admin` + section state | 014C admin axe when login OK |
| F Messaging | `/messages`, account messages | Prior phase screenshots |
| G AI | `AiAssistantWidget` mocks, `AI_ASSISTANT_ENABLED=false` in load | No real Gemini |
| H Reports/exports | account reports, admin exports | Unit coverage |
| I Security | adversarial 014A matrix referenced | Read-only verification |
| J DR / reliability | 012/013 docs | Not redeployed |
| K SEO / privacy | `SeoRouteHead`, `/privacy`, `/terms` | Build + public routes |

Full interactive walk of every admin subsection: **PARTIAL** (spot-check via `/admin` + automated suites; not manual 15-section checklist in this turn).