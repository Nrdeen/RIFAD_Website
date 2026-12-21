# Privacy and redaction

- Gate B transcripts stored under `artifacts/gate-b/` with phone/email patterns masked (`05*****01` style).
- No attachment bytes from production; synthetic fixtures only.
- Logs strip `GEMINI_API_KEY`, `sid=`, `csrf`, cookies, and `Authorization`.
- Customer prompts must not include live user PII from `data/store.json`; harness uses synthetic seed only.
- Admin prompts must not paste commission bank details or national IDs (not in eval datasets).