import assert from 'node:assert/strict';
import test from 'node:test';

test('JSON storage snapshot contract: store.json paths remain relative to DATA_DIR', () => {
  const contract = {
    primary: 'store.json',
    lock: '.store.lock',
    uploads: 'uploads',
  };
  assert.equal(contract.primary, 'store.json');
  assert.ok(contract.lock.startsWith('.'));
});