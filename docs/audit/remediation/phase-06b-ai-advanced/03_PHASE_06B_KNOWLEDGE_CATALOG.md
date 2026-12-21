# Platform knowledge catalog (v1)

**File:** `server/ai/knowledge/platformKnowledge.v1.json`

Each entry includes:

- `id` — stable key (`kb_*`)
- `titleAr` / `titleEn`
- `route` — in-app path when applicable
- `accessClass` — `public` | `auth` | `admin`
- `sourceRef` — file or view reference used to author the snippet
- `bodyAr` / `bodyEn` — short factual text only (no invented features)

Entries cover marketplace routes, calculators (weight, transport, commission), policies (listing rules, contact), breeder directory, and dashboard pointers for signed-in sellers.

**Refresh:** bump JSON version field when routes change; re-run RAG unit tests.