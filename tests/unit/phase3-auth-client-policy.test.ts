import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validatePasswordClient } from '../../src/lib/auth-validation';

test('client password policy matches server minimum 8 for standard accounts', () => {
  assert.match(validatePasswordClient('short') || '', /8/);
  assert.equal(validatePasswordClient('short1234'), null);
});