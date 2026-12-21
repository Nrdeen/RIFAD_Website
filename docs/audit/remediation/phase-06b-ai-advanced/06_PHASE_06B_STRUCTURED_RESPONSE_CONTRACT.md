# Structured response contract v1

**Types:** `AiStructuredResponseV1` in `server/ai/types.ts`  
**Builder / validator:** `server/ai/structuredResponse.ts`

## Shape

```json
{
  "version": 1,
  "text": "…",
  "listingCards": [],
  "breederCards": [],
  "stats": {},
  "links": [{ "href": "/…", "labelAr": "…", "labelEn": "…" }],
  "calculator": { "kind": "…", "hintAr": "…" },
  "followUps": ["…"]
}
```

## Server rules

- Attached on `AiChatResponse.structured` in `finalizeResponse`.
- `validateStructuredResponseV1` caps text length and card counts.
- UI: SafeMarkdown for `text`; widget may render `followUps` and links (minimal 006B surface).

## Client

- API types in `src/lib/api.ts` should include optional `structured` for forward compatibility.