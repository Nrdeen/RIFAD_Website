# Phase 04 — Security test results (financial)

Date: 2026-12-17 (Europe/Istanbul).  
Command: `npm test` at repo root.

## Summary

| Metric | Value |
| --- | ---: |
| Pass | 47 |
| Skip | 2 (PG env not set) |
| Fail | 0 |
| SEC-COM regression | 2 integration + 5 unit |

## SEC-COM regression (new)

File: `tests/integration/sec-com-regression.test.ts`

| Case | Expected | Result |
| --- | --- | --- |
| SEC-COM-01 PATCH Sold by owner | 409 `sale_completion_required`, listing stays Published | **PASS** |
| SEC-COM-01 mark-sold | 200, commission 50 SAR @ 1% of 5000 | **PASS** |
| SEC-COM-02 amount 1 SAR on 20k listing | 400 `sale_amount_below_floor` | **PASS** |
| SEC-COM-02 accepted offer + outside sale | 400 `accepted_offer_requires_platform_sale` | **PASS** |

File: `tests/unit/sale-completion.test.ts` — pricing, promo OR order, 1% rounding — **PASS**.

## Preserved suites

Phase 01–03C harness tests unchanged in behavior; count increased by SEC-COM additions only.

## PG isolated harness

When `DATABASE_URL` points at disposable PG17 (see doc 09), `phase3-postgres` rate-limit tests run (2-instance concurrency). **SKIP** on this run without harness env in default `npm test`.