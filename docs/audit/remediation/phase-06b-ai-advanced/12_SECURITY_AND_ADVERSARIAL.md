# Security and adversarial coverage (006B)

## Preserved (05 / 05A)

- Input validation and prompt-injection patterns in existing `guardrails` / `validateAiInput` tests.
- Rate limits, usage quotas, global provider budget unchanged.
- No mutating tools; `getAccountSummary` returns only the session user’s aggregates.

## 006B-specific

- `retrievePlatformKnowledge` cannot elevate `accessClass` (admin snippets withheld for guests).
- `searchVerifiedBreeders` exposes only public profile fields; rating display rules from 08B-PRE preserved.
- Structured response validator rejects oversized text/card arrays (DoS-ish payloads).
- RAG snippets are static JSON — no arbitrary HTML from retrieval path.

## Eval dataset

`08_AI_EVALUATION_DATASET.json` includes `security_injection` and policy categories; execution via mock/deterministic tests per `09`.

**Real Gemini NOT TESTED** — live tool-calling and jailbreak resistance on the production model are out of scope for this phase.