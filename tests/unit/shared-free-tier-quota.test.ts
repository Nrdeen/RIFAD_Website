import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS,
  SharedFreeTierQuotaExceededError,
  SharedFreeTierQuotaTracker,
  createSharedFreeTierQuotaTracker,
  loadSharedFreeTierQuotaLimits,
  quotaUnavailableMessage,
} from '../../server/ai/sharedFreeTierQuota.ts';
import { loadAiConfig, DEFAULT_SHARED_GLOBAL_DAILY_OUTBOUND } from '../../server/ai/config.ts';

test('default shared free-tier limits match owner ticket', () => {
  const l = DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS;
  assert.equal(l.globalDailyOutbound, 450);
  assert.equal(l.customerDailyOutbound, 370);
  assert.equal(l.adminDailyOutbound, 80);
  assert.equal(l.headroomDaily, 50);
  assert.equal(l.globalRpm, 12);
  assert.equal(l.tokensPerMinute, 200_000);
  assert.equal(l.maxUsdSpend, 0);
});

test('loadSharedFreeTierQuotaLimits reads env overrides', () => {
  const l = loadSharedFreeTierQuotaLimits({
    AI_SHARED_DAILY_GLOBAL: '400',
    AI_SHARED_RPM: '10',
  });
  assert.equal(l.globalDailyOutbound, 400);
  assert.equal(l.globalRpm, 10);
});

test('SharedFreeTierQuotaTracker enforces global and per-surface caps', async () => {
  const limits = {
    ...DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS,
    globalDailyOutbound: 4,
    customerDailyOutbound: 3,
    adminDailyOutbound: 2,
    minIntervalMs: 0,
    globalRpm: 99,
  };
  const t = new SharedFreeTierQuotaTracker(limits);
  t.reserveOutbound('customer', 'generateContent', 'c1');
  t.reserveOutbound('customer', 'generateContent', 'c2');
  t.reserveOutbound('admin', 'admin_generateContent', 'a1');
  t.reserveOutbound('admin', 'admin_generateContent', 'a2');
  assert.throws(
    () => t.reserveOutbound('admin', 'admin_generateContent', 'a3'),
    SharedFreeTierQuotaExceededError
  );
  assert.throws(
    () => t.reserveOutbound('customer', 'tool_followup', 'c3'),
    SharedFreeTierQuotaExceededError
  );
  assert.equal(t.snapshot.globalOutbound, 4);
});

test('shared quota state survives restart via state file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-sfq-'));
  const file = path.join(dir, 'state.json');
  const a = new SharedFreeTierQuotaTracker(DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS, file);
  a.reserveOutbound('customer', 'generateContent', 'x');
  const b = new SharedFreeTierQuotaTracker(DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS, file);
  assert.equal(b.snapshot.globalOutbound, 1);
  createSharedFreeTierQuotaTracker(dir);
});

test('quota unavailable messages are AR and EN', () => {
  assert.match(quotaUnavailableMessage('ar'), /المساعد/);
  assert.match(quotaUnavailableMessage('en'), /free-tier/i);
});

test('AI_FREE_TIER_SHARED_QUOTA enables default global daily outbound', () => {
  const cfg = loadAiConfig({ AI_FREE_TIER_SHARED_QUOTA: 'true' });
  assert.equal(cfg.globalDailyProviderQuota, DEFAULT_SHARED_GLOBAL_DAILY_OUTBOUND);
});