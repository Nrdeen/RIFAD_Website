# Phase 06A — xlsx removal re-verification

| Surface | Result |
| --- | --- |
| `package.json` dependencies | **no xlsx** |
| `npm ci --omit=dev` workspace | `npm ls xlsx` → empty |
| Static scan `src/`, `server/`, `scripts/` | **no import** |
| Root `npm run build` | does not bundle xlsx |
| Integration `phase06a-supply-chain.test.ts` | PASS |

Nested trees **`finalproje/`**, **`_marai_admin_design/`** still contain `exportReports.ts` + local `package-lock` xlsx — **not** root deploy entry; admin Excel export there is out of OCI root image if only root `npm ci --omit=dev` is used.

Dynamic `require('xlsx')`: **none** in root app paths (walk test).