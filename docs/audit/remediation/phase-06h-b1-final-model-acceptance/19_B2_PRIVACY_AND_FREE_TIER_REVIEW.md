# B2 privacy & Gemini free-tier terms review

**Read date:** 2026-12-19 (Europe/Istanbul, UTC+3)  
**MIRBAH policy:** Tier 3 B2 uses **synthetic fixtures only** — no production user PII in prompts.  
**Scope:** Document review for owner decision — **not** legal advice.

## Distinction (required)

| Approval | Meaning |
|----------|---------|
| **Technical B2 acceptance** | Owner-signed `14_B2_OWNER_APPROVAL_PACKET.md` — model/quota/rubric pass on synthetic eval |
| **Commercial deployment** | Separate business, regulatory, and contractual review for live Mirbah users — **not** granted by B2 |

---

## Official sources consulted

| Document | URL | Notes |
|----------|-----|--------|
| Gemini API Additional Terms of Service | https://ai.google.dev/gemini-api/terms | Primary source for unpaid vs paid data use |
| Google APIs Terms of Service (base) | https://developers.google.com/terms | Incorporated by reference; Submission of Content, API Prohibitions |
| Available regions (Gemini API / AI Studio) | https://ai.google.dev/gemini-api/docs/available-regions | Country/territory allow-list |
| Google Privacy Policy | https://policies.google.com/privacy | Referenced for unpaid data use |
| Prohibited Use Policy | https://policies.google.com/terms/generative-ai/use-policy | Linked from Additional Terms § Use Restrictions |

*(Alternate mirror used by AI Studio: https://aistudio.google.com/docs/terms — same Additional Terms family.)*

**Terms version noted on page:** “Effective **March 23, 2026**” (future effective date printed on the live page at time of read).

---

## Unpaid vs paid classification (MIRBAH USD $0 intent)

| Class | When it applies | Data use (summary) |
|-------|-----------------|-------------------|
| **Unpaid Services** | Free quota on Gemini API **without** active Cloud Billing on the API project | Google may use prompts and responses to **provide, improve, and develop** products and ML; human reviewers **may** read/annotate API I/O (disconnected from account/key/project first) |
| **Paid Services** | Paid quota, **or** API access through a Cloud project with an **active billing account** (even if some usage is free-tier quota) | Google **does not** use prompts/responses to improve products; processing under **DPA** (data processor); limited logging for safety/policy |

**Owner operational requirement for $0 eval:** Keep the API project **without** active Cloud Billing if the goal is strictly to avoid Paid-Service classification and paid routing — and confirm in Google Cloud Console before Tier 3. Activating billing reclassifies data handling per Additional Terms (Paid Services data section).

---

## Free-tier data processing & retention (Unpaid Services)

From Gemini API Additional Terms, **“How Google Uses Your Data”** (Unpaid):

1. **Use for improvement:** Submitted content and generated responses may be used to provide, improve, and develop Google products and ML technologies (including enterprise products), consistent with the Privacy Policy.  
2. **Human review:** Reviewers may read and annotate API input/output after disconnection from Google Account, API key, and Cloud project.  
3. **Sensitivity:** Google instructs: **do not submit sensitive, confidential, or personal information** to Unpaid Services.  
4. **License:** Submission of Content license in API Terms extends to prompts (incl. system instructions, cached content, files) and generated responses as needed for Google’s use.  
5. **Tuning uploads:** Content uploaded for model tuning is used only for tuning; retention tied to tuned models until deletion.  
6. **Grounding features:** If Grounding with Google Search/Maps is enabled, additional 30-day storage and use for debugging/testing applies (separate subsections) — **MIRBAH B2 plan avoids paid grounding** (`19` / packet `14`).

**Training / retention (plain language):** Unpaid tier is **not** “private by default”; Google may use content for **product and model improvement**, with **human review** possible. Specific retention durations for ordinary generateContent prompts are **not** spelled out in the Additional Terms excerpt; safety logging on Paid tier is described as **limited period** for policy enforcement only.

---

## Regional restrictions

From **Available regions** documentation:

- API clients may be accessed **only in listed countries/territories**.  
- **Saudi Arabia** and **Türkiye** appear on the published allow-list (read 2026-12-19).  
- If the developer or end-user is outside the list, Google directs users to alternatives (e.g. Gemini Enterprise Agent Platform) — verify current list before B2.  
- **EEA / Switzerland / UK:** Additional Terms state that **Paid Services** data-handling terms apply to **all** Services (including unpaid quota) for users in those regions — stricter DPA-style treatment even on free quota.

**MIRBAH note:** Eval runs from owner machine region must match an allowed territory; production user geography is a **commercial deployment** question.

---

## Commercial & use-type conditions

From Additional Terms **Use Restrictions**:

- Services are for developers building with Google AI for **professional or business purposes**, **not for consumer use** (as stated in terms).  
- API clients may only be made available to users **within an available region**.  
- For API clients offered to users in **EEA, Switzerland, or UK**, only **Paid Services** may be used (terms as written).  
- Must comply with **Prohibited Use Policy** and API Prohibitions (no competing-model development, reverse engineering, bypassing safety, clinical/medical-device use, etc.).  
- **Generated content:** Google does not claim ownership; user responsible for lawful use and attribution where required.

**Implication for Mirbah:** A **live marketplace assistant** aimed at consumers is **not** the same as a **controlled synthetic B2 eval** — commercial launch needs separate compliance review even if B2 passes technically.

---

## MIRBAH B2 mitigations (synthetic Tier 3)

| Control | Purpose |
|---------|---------|
| Synthetic prompts only (`16`) | Align with “no sensitive/personal data” on Unpaid tier |
| No billing / paid SKU / grounding | Stay on Unpaid classification if billing remains off |
| `MIRBAH_B1_DISABLE_MODEL_FALLBACK` | Avoid unintended paid model routes |
| Emergency stop + quota ledgers | Cap exposure and auditable stop |
| Artifact redaction | No `AIza…` keys in docs |

---

## Owner sign-off checklist (informational)

- [ ] Confirm API project billing state matches intended Unpaid vs Paid classification.  
- [ ] Confirm operator region ∈ current allow-list.  
- [ ] Accept Unpaid-tier data-use terms for synthetic eval **or** move eval to Paid/DPA path (would violate USD $0 goal).  
- [ ] Separate commercial launch review if product serves consumers in KSA / other markets.

**B2 technical acceptance does not replace this checklist for production.**