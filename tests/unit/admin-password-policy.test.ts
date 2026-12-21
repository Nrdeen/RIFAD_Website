import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  passwordMinLength,
  validatePasswordWithPolicy,
} from '../../server/auth/passwordPolicy';
import { validatePassword } from '../../server/auth/phone';

test('standard policy minimum 8 for buyers and sellers', () => {
  assert.equal(passwordMinLength('standard'), 8);
  assert.equal(validatePassword('short1'), 'كلمة المرور يجب ألا تقل عن 8 أحرف');
  assert.equal(validatePassword('short1234'), null);
});

test('admin policy requires 12 characters in all environments', () => {
  const prev = process.env.NODE_ENV;
  for (const env of ['development', 'production', 'test']) {
    process.env.NODE_ENV = env;
    assert.equal(passwordMinLength('admin'), 12);
    assert.equal(
      validatePasswordWithPolicy('12345678', { policy: 'admin' }),
      'كلمة المرور يجب ألا تقل عن 12 حرفاً'
    );
    assert.equal(validatePasswordWithPolicy('Synth-Admin-Pass12', { policy: 'admin' }), null);
  }
  process.env.NODE_ENV = prev;
});

test('admin policy stays 12 in production', () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.equal(passwordMinLength('admin'), 12);
    assert.equal(validatePasswordWithPolicy('12345678', { policy: 'admin' }), 'كلمة المرور يجب ألا تقل عن 12 حرفاً');
  } finally {
    process.env.NODE_ENV = prev;
  }
});