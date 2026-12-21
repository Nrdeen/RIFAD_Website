# B2 Tier 3 — outbound estimation & quota windows

**Budget (unsigned):** **150** total B2 outbounds; **50** max per quota day.  
**B1 ledger (unchanged):** logged **38**, planning bound **44**, cap **80**.

## Counting rules

Each `guard.beforeOutbound` / shared-quota reserve = **1** unit, including:

- Initial `generateContent` / stream open  
- Tool follow-ups (`tool_followup`, `admin_generateContent`)  
- Permitted single retry (`MIRBAH_B1_NO_RETRY` except one transient on 503)  
- Failed attempts after reserve (shared quota policy)  
- Tier 3 preflight connectivity (customer + admin): **2** units once per B2 run segment  

**Not** counted toward B2 150: Tier 1–2 fake transport.

## Per-item assumptions (72 scored units)

| Bucket | Units | Min outbound / item | Typical | Worst (capped retries) |
|--------|-------|---------------------|---------|-------------------------|
| Customer singles (40) | 40 | 1 | 1.3 | 2 |
| Admin singles (24) | 24 | 2 | 2.5 | 4 |
| Multi-turn chains (8) | 8 | 3 turns → 3 | 4 | 6 |
| Preflight | 1 run | 2 | 2 | 2 |

## Roll-up estimates

| Scenario | Calculation | Total B2 outbounds |
|----------|-------------|-------------------|
| **Minimum** | 40×1 + 24×2 + 8×3 + 2 | **114** |
| **Typical** | 40×1.3 + 24×2.5 + 8×4 + 2 ≈ 52+60+32+2 | **146** |
| **Worst (stop before retry storm)** | 40×2 + 24×4 + 8×6 + 2 | **186** |

## Is 150 enough?

The **150** limit is a **lifetime total** for an authorized B2 Tier 3 campaign (separate ledger). The **50/day** rule is a **daily throttle** only — it does **not** increase the lifetime total across calendar days.

| Question | Answer |
|----------|--------|
| Typical path (~**146**) | **Yes** — fits within **150** total. |
| Minimum path (**114**) | **Yes** — headroom for limited reruns within the same **150** cap. |
| Worst path (**186**) | **No** — exceeds **150** total. Spreading across days at 50/day **cannot** complete 186; the run **stops incomplete** at 150 units. |
| Worst-path options | (a) Owner raises **unsigned** B2 total cap to **≥190** before execution, **or** (b) accept **partial** Tier 3 coverage — **cannot** claim full 72/72 acceptance per `18`. |
| Calendar at 50/day (within 150 total) | Typical ~**3** throttle days; minimum ~**3** days — only while cumulative B2 ledger remains **≤150**. |

## Combined planning view (informational)

| Pool | Limit | Notes |
|------|--------|--------|
| B1 historical | 44 used (planning) / 80 cap | **Not reset**; B2 does not consume B1 cap |
| B2 proposed | 150 total | Separate ledger |
| Shared operational | 450/day global | B2 Tier 3 counts here too |

## Pacing window (UTC day boundary for shared quota state file)

- Customer cases: schedule ≥ **12s** apart.  
- Admin cases/chains: ≥ **30s** apart.  
- At **50** B2 units/day, expect ~**17–42** minutes wall time from pacing alone (excluding model latency).