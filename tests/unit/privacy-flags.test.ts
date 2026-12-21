import assert from 'node:assert/strict';
import test from 'node:test';
import { isAccountDeletionWorkerEnabled } from '../../server/privacy/flags';
import { buildPrivacyExportBundle } from '../../server/privacy/export';

test('deletion worker disabled by default', () => {
  assert.equal(isAccountDeletionWorkerEnabled({}), false);
  assert.equal(isAccountDeletionWorkerEnabled({ PRIVACY_ACCOUNT_DELETION_WORKER: '1' }), true);
});

test('export bundle excludes credential fields', () => {
  const b = buildPrivacyExportBundle({
    user: { id: 'u1', name: 'Test', phone: '0500000000' },
    listingIds: ['lst_1'],
  });
  assert.equal((b.subject as { userId: string }).userId, 'u1');
  assert.ok(!('passwordHash' in b));
});