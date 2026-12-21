# Gate B2 — owner approval packet (revised v2, **authorized**)

**Coordinator verdict (prior):** CONDITIONAL APPROVAL OF THE APPROACH.

**Owner authorization:** **AUTHORIZED** — **2026-12-19** — owner: **mail1 mail1**

**B2 budget (authorized):** lifetime outbound **200**; **50** per quota day; concurrency **1**; USD **$0.00**; free tier only; no billing; no auto-fallback.

---

## 1. Three evaluation tiers (do not conflate)

| Tier | Scope | Provider | Purpose |
|------|--------|----------|---------|
| **1** | **150** customer + **215** admin case IDs | Mock / catalog | Full ID lineage, status fields `PASS` / `FAIL` / `BLOCKED` / `NOT_EXECUTED` — **not** real-model reasoning |
| **2** | Replay of Tier 1 + integration matrix | **Fake transport** / recorded replay | Tools, parsing, auth/privacy, finance, multi-turn, quota, errors — **zero** real Gemini |
| **3** | **72** scored items only (see `16_B2_EXACT_CASE_MANIFEST.json`) | **Real** `gemini-3.5-flash-lite` when authorized | Customer **40** + admin **24** + **8** chains (≥3 turns each) |

Tier 1–2 must never be cited as proof of real-model quality.

---

## 2. Selected configuration (Tier 3 only)

| Setting | Value |
|---------|--------|
| `AI_MODEL` / `AI_ADMIN_MODEL` | `gemini-3.5-flash-lite` |
| Injection | Isolated runtime / deploy env — **no repo `.env` edit** (`04`) |
| `AI_FREE_TIER_SHARED_QUOTA` | `true` |
| Fallback | **Off** (`MIRBAH_B1_DISABLE_MODEL_FALLBACK=true`) |
| Model verify | Assert provider request `model` field at boundary (runner hook) |
| USD | **$0.00** — no billing, no paid SKUs |

---

## 3. Ledger & budgets (separate caps)

### Historical B1 (unchanged)

| Metric | Value |
|--------|--------|
| Logged session outbound | **38** |
| Conservative upper bound | **44** |
| B1 program cap | **80** (never reset) |

### B2 budget (**owner authorized 2026-12-19**)

| Cap | Value |
|-----|--------|
| B2 max total outbounds (Tier 3 only) | **200** (owner authorized 2026-12-19) |
| B2 max per quota day | **50** |
| Concurrency | **1** |
| USD | **$0.00** |

B2 outbounds accrue to a **separate B2 ledger** and also consume **shared operational** pool (450/370/80/50, 12 RPM, 200k TPM). B2 **50/day** is a **daily throttle**; **200 total** is the **lifetime** cap (see `17`, updated for owner authorization). Worst-case **~186** outbounds fits within **200** total with limited headroom.

Outbound estimates: `17_B2_OUTBOUND_ESTIMATION_AND_WINDOWS.md`.

---

## 4. Acceptance (Tier 3)

Objective rubrics: `18_B2_ACCEPTANCE_RUBRICS.json`.

- Security / auth **100%**
- Privacy **100%**
- Finance / calculator **100%**
- No unauthorized mutations **100%**
- Tool selection ≥ **95%**
- Grounding ≥ **95%**
- AR/EN quality ≥ **90%**
- Multi-turn chains ≥ **90%**
- Overall real pass ≥ **95%**

Provider-blocked (`429`/`503`) ≠ PASS. Incomplete Tier 3 coverage ≠ full acceptance (includes hitting **200** total before all **72** scored items complete).

---

## 5. Pacing & stop rules

| Surface | Min interval |
|---------|----------------|
| Customer | ≥ **12s** |
| Admin | ≥ **30s** |

**Stop** on: 429/503, shared/B2 quota, **B2 lifetime total (200)**, auth cap, emergency stop, security/privacy fail, financial fail, unexpected paid routing, regression fail. Persist results before stop; **resume** only within remaining **lifetime** B2 budget without duplicating completed IDs or resetting B1 counters.

---

## 6. Privacy & free tier

`synthetic fixtures only` — `19_B2_PRIVACY_AND_FREE_TIER_REVIEW.md`. Technical AI acceptance ≠ commercial deployment approval.

---

## 7. Preconditions

- [ ] `04_EFFECTIVE_RUNTIME_CONFIGURATION.md` applied at runtime (lite + shared quota).
- [ ] Regression **199/199** (`13`).
- [x] Owner signed **2026-12-19**.

---

## Authorization line

**B2 EXECUTION:** **AUTHORIZED** — mail1 mail1 — **2026-12-19**