# Read-only tool registry

**Source:** `server/ai/tools/registry.ts`

| ID | Access | Purpose |
|----|--------|---------|
| `searchPublishedListings` | public | Published listings + Saudi filters |
| `getBreedPriceGuides` | public | Indicative breed guides |
| `getMarketStats` | public | Min/median/avg/max on published data |
| `compareListingsOrBreeds` | public | Side-by-side compare |
| `searchVerifiedBreeders` | public | Verified breeders (public fields) |
| `retrievePlatformKnowledge` | public | KB snippets via RAG |
| `getAccountSummary` | auth | Session user counts + dashboard hints only |

**Gemini live:** new tool names should be registered in `geminiProvider.ts` function declarations before production Gemini uses them (plan in `16`; not validated live).

**Mock provider:** exercises help/market paths with `knowledgeSnippets` without function calls.