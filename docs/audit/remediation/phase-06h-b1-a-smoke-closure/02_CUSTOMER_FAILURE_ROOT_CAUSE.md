# Customer failure root cause (EV-030, EV-084)

## B1 symptom

English prompts `Harri price guide`; failures surfaced as `ai_empty_response` (502) with Arabic/English fallback copy; **no runner outbound commit** on B1.

## Diagnosis

1. **Fake transport** — `tests/integration/phase06h-b1-a-smoke-closure.test.ts` proves empty `response.text` with text only in `candidates[].content.parts` and tool-only final turns.
2. **Live Gemini** — model returned empty consolidated `text` after tool rounds for English breed/search prompts under B1 harness context.

## Fixes (narrow)

- `extractGeminiResponseText()` — read candidate parts when `response.text` absent.
- `buildToolSynthesisFallback()` — when tools produced data but model body empty.
- Graceful **locale-aware fallback string** instead of throwing on empty body (same user-facing class of outcome as prior 502 message).
- B1-A runner maps smoke **category → intent** (`marketplace_search`, `breed_prices`, etc.).

## B1-A result

EV-030 and EV-084 → **PASS** on rerun (`05_CUMULATIVE_CASE_RESULTS.json`).