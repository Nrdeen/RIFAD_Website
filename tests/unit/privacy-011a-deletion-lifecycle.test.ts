import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PrivacyDeletionRequestStore } from '../../server/privacy/deletionRequestStore';
import { canExecuteAccountDeletionEngine } from '../../server/privacy/legalHold';
import { runSyntheticAccountDeletion } from '../../server/privacy/deletionEngine';

test('legal hold blocks deletion engine even when worker flag is on', () => {
  assert.equal(
    canExecuteAccountDeletionEngine({
      PRIVACY_ACCOUNT_DELETION_WORKER: '1',
      PRIVACY_DELETION_EXECUTION_MODE: 'synthetic',
      PRIVACY_LEGAL_HOLD: '1',
    }),
    false
  );
});

test('deletion request lifecycle transitions and idempotent create', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-pdr-'));
  const store = new PrivacyDeletionRequestStore(dir);
  await store.ready;
  const a = store.createRequest({ userId: 'u1', reason: 'test' });
  const b = store.createRequest({ userId: 'u1', reason: 'dup' });
  assert.equal(a.id, b.id);
  store.transition({ id: a.id, toStatus: 'verification', actorType: 'admin', actorId: 'adm' });
  store.transition({ id: a.id, toStatus: 'pending_review', actorType: 'admin', actorId: 'adm' });
  store.transition({ id: a.id, toStatus: 'approved', actorType: 'admin', actorId: 'adm' });
  store.transition({
    id: a.id,
    toStatus: 'scheduled',
    actorType: 'admin',
    actorId: 'adm',
    scheduledFor: new Date().toISOString(),
  });
  const rec = store.getById(a.id);
  assert.equal(rec?.status, 'scheduled');
});

test('synthetic deletion engine blocked without execution mode', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirbah-pdr-'));
  const store = new PrivacyDeletionRequestStore(dir);
  await store.ready;
  const req = store.createRequest({ userId: 'u2' });
  store.transition({ id: req.id, toStatus: 'verification', actorType: 'system' });
  store.transition({ id: req.id, toStatus: 'pending_review', actorType: 'system' });
  store.transition({ id: req.id, toStatus: 'approved', actorType: 'system' });
  store.transition({ id: req.id, toStatus: 'scheduled', actorType: 'system' });
  const repo = { findUserById: async () => ({ id: 'u2' }) };
  const result = await runSyntheticAccountDeletion({
    env: { PRIVACY_ACCOUNT_DELETION_WORKER: '1' },
    repo: repo as never,
    store,
    requestId: req.id,
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'deletion_execution_blocked');
});