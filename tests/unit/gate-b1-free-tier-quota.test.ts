import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_B1_QUOTA_LIMITS,
  GateB1FreeTierQuotaTracker,
  GateB1QuotaExceededError,
} from '../../server/ai/gateB1FreeTierQuota.ts';

test('GateB1FreeTierQuotaTracker enforces session and admin caps', () => {
  const limits = {
    ...DEFAULT_B1_QUOTA_LIMITS,
    maxOutboundSession: 3,
    admin: { ...DEFAULT_B1_QUOTA_LIMITS.admin, rpd: 2 },
    minIntervalMs: 0,
  };
  const t = new GateB1FreeTierQuotaTracker(limits);
  t.reserveOutbound('admin', 'admin_generateContent', 'a')();
  t.reserveOutbound('admin', 'admin_generateContent', 'b')();
  assert.throws(() => t.reserveOutbound('admin', 'admin_generateContent', 'c'), GateB1QuotaExceededError);
  t.reserveOutbound('customer', 'generateContent', 'c')();
  assert.equal(t.snapshot.sessionOutbound, 3);
});