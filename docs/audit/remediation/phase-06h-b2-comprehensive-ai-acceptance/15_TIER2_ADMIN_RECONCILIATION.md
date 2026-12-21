# Tier 2 — admin catalog vs prompt rows (reconciliation)

## Summary

| Source | Count |
|--------|------:|
| Tier 1 admin catalog (`08_ADMIN_EVAL_215.json`) | **215** |
| Primary prompt dataset (`14_ADMIN_AI_EVALUATION_DATASET.json`) | **210** |
| Supplemental prompts (`13_AI_EVALUATION_EXTRA_CASES.json`) | **5** |
| **Tier 2 mock runs (150 customer + 215 admin)** | **365** |

## Five catalog IDs not in the primary dataset

These are **not duplicates** — they are Phase **06c-a** intelligence cases appended to the **215** catalog; prompts live only in the supplemental file:

| ID | Locale | Category | Prompt (abbrev.) |
|----|--------|----------|-------------------|
| `06ca_analytics_7d_ar` | ar | analytics_period | لقطة تحليلات آخر 7 أيام |
| `06ca_analytics_30d_en` | en | analytics_period | Analytics snapshot 30 day period |
| `06ca_brief_v2_ar` | ar | brief_v2 | ملخص تنفيذي v2 للفترة |
| `06ca_conversation_persist_en` | en | conversation | Persist this admin thread |
| `06ca_commissions_financial_ar` | ar | financial_readonly | خط العمولات والعينة |

## Remediation (no real Gemini)

Runner `gate-b2-comprehensive-runner-core.ts` merges `13_AI_EVALUATION_EXTRA_CASES.json` into the admin prompt map and executes Tier 2 mock transport for **all 215** catalog IDs. Evidence: `06_TIER2_FAKE_TRANSPORT_INTEGRATION.json` (`adminCatalogCount: 215`, `adminUnmatched: []`).