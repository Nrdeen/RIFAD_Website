import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REGISTER_ACK_MESSAGE } from '../../server/auth/registerMessages';
import { RateLimiter } from '../../server/auth/rateLimit';
import { InMemoryRateLimitStore, JsonFileRateLimitStore } from '../../server/auth/rateLimitStore';
import { validatePassword } from '../../server/auth/phone';
import {
  isSessionIncidentExecuteTarget,
  parseSessionIncidentExecuteUserIds,
  previewUserSessionIncident,
  sessionRef,
} from '../../server/security/sessionIncident';
import { canEditListing, canAccessConversation } from '../../server/auth/policy';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('SEC-ENUM-01 register ack message does not reveal account existence', () => {
  assert.ok(!REGISTER_ACK_MESSAGE.includes('مسجل مسبقاً'));
  assert.ok(!REGISTER_ACK_MESSAGE.includes('409'));
});

test('standard password policy requires at least 8 characters', () => {
  assert.equal(validatePassword('short'), 'كلمة المرور يجب ألا تقل عن 8 أحرف');
  assert.equal(validatePassword('short1234'), null);
});

test('SEC-RATE-01 shared store survives new RateLimiter instances', async () => {
  const store = new InMemoryRateLimitStore();
  const now = { t: 1_000_000 };
  const a = new RateLimiter({ max: 2, windowMs: 60_000, store, now: () => now.t });
  const b = new RateLimiter({ max: 2, windowMs: 60_000, store, now: () => now.t });
  await a.hit('ip:1');
  await a.hit('ip:1');
  const blocked = await b.check('ip:1');
  assert.equal(blocked.allowed, false);
});

test('SEC-RATE-01 json file store persists buckets', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-rate-'));
  const storeA = new JsonFileRateLimitStore(dir);
  storeA.write('login:ip:9', { count: 3, resetAt: Date.now() + 60_000 });
  const storeB = new JsonFileRateLimitStore(dir);
  assert.equal(storeB.read('login:ip:9')?.count, 3);
});

test('session incident execute uses explicit allowlist only (prefixes grant no privilege)', () => {
  const allow = parseSessionIncidentExecuteUserIds('usr_synth_incident_target,usr_test_lab');
  assert.equal(isSessionIncidentExecuteTarget({ id: 'usr_live_1' }, allow), false);
  assert.equal(isSessionIncidentExecuteTarget({ id: 'usr_synth_abc' }, allow), false);
  assert.equal(isSessionIncidentExecuteTarget({ id: 'usr_synth_incident_target' }, allow), true);
  assert.equal(isSessionIncidentExecuteTarget({ id: 'usr_test_lab' }, allow), true);
  assert.equal(isSessionIncidentExecuteTarget({ id: 'usr_x' }, allow), false);
});

test('session incident preview never returns full session ids', () => {
  const fullId = 'a'.repeat(64);
  const allow = parseSessionIncidentExecuteUserIds('usr_synth_preview');
  const preview = previewUserSessionIncident(
    { id: 'usr_synth_preview', name: 'SYNTH' },
    [
      {
        id: fullId,
        userId: 'usr_synth_preview',
        createdAt: 1,
        lastSeenAt: 2,
        expiresAt: Date.now() + 60_000,
      },
    ],
    {
      idleMs: 86_400_000,
      nowMs: 3,
      allowedExecuteUserIds: allow,
      executeEnabled: true,
    }
  );
  assert.equal(preview.sessionRefs[0], sessionRef(fullId));
  assert.notEqual(preview.sessionRefs[0], fullId);
});

test('RBAC policy denies non-owner listing edit and foreign conversation', () => {
  const seller = { id: 'usr_s1', role: 'seller' as const };
  const buyer = { id: 'usr_b1', role: 'buyer' as const };
  assert.equal(canEditListing(buyer, { sellerId: 'usr_s1' }), false);
  assert.equal(canEditListing(seller, { sellerId: 'usr_s1' }), true);
  assert.equal(
    canAccessConversation(buyer, { buyerId: 'usr_other', sellerId: 'usr_s1' }),
    false
  );
});