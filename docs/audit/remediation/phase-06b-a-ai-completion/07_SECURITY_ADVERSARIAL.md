# Security / adversarial (006B-A)

- Preserved 05/05A suites; new adapter tests do not weaken injection handling.
- Eval injection prompts resolve to PASS via `validateAiInput` or chat rejection.
- Account tool requires session user id on Gemini path.