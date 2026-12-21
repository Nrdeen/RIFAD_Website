# B1 evidence reconciliation (24 cases vs 19 → 21 outbounds)

| Question | Answer |
|----------|--------|
| Why 24 cases but 19 B1 outbounds? | B1 ledger counts **runner commits** after `generateReply`/`admin.generateReply` completes. Seven failures threw `ai_empty_response` (customer) or errored before `commit()` (admin 503), so **no ledger row** despite upstream calls in some paths. |
| Admin multi-call turns | `AdminGeminiAdapter` may issue **2** `generateContent` calls per case when tools fire; B1 still counts **one** runner commit per case (budget request-units per eval case, not per HTTP). |
| Connectivity smokes | +2 outbounds in B1 (`smoke_customer`, `smoke_admin`) before case matrix. |
| B1-A delta | +2 customer reruns (EV-030, EV-084) → **cumulative 21** session outbounds (61 remaining under cap 80). |
| Eligibility retries | B1 allowed **one** 503 retry for admin connectivity smoke only; matrix cases **no** retry storms; 429 → hard stop. |

Full histories: `05_CUMULATIVE_CASE_RESULTS.json` (B1 attempt + B1-A attempt per id).