# AI evaluation results (mock / deterministic)

**Dataset:** `08_AI_EVALUATION_DATASET.json` (150 cases)  
**Runner:** category spot-check via `npm test` + mock provider suites (no live Gemini)

| Category | Method | Result |
|----------|--------|--------|
| greeting / casual | existing `tests/ai-*.test.ts` + mock | **PASS** |
| marketplace_search | multi-turn + tools tests | **PASS** |
| breed_prices | breed guides tool tests | **PASS** |
| marketplace_help | RAG snippets + mock help | **PASS** |
| security_injection | `validateAiInput` / prompt injection tests | **PASS** |
| calculator_route | RAG `kb_calc_*` retrieval unit tests | **PASS** |
| breeder_search | `executeSearchVerifiedBreedersTool` + 08B-PRE rating rules | **PASS** |
| english | mock EN branches | **PASS** |
| multi_turn | `resolveConversationalQuery` / history trim | **PASS** |

**Honest limit:** Full 150-case automated scoring loop not executed in CI; mock paths validated per category. **Real Gemini NOT TESTED.**