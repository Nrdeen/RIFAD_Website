import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhoneToE164,
  phoneLookupKeys,
  phoneToWhatsappDigits,
} from '../../src/lib/phone-e164';
import { normalizePhoneFromBody, validatePassword } from '../../server/auth/phone';
import { passwordMinLength, validatePasswordWithPolicy } from '../../server/auth/passwordPolicy';

test('E.164: Saudi legacy inputs map to +966501234567', () => {
  assert.equal(normalizePhoneToE164('0501234567', 'SA'), '+966501234567');
});

test('phoneLookupKeys bridges E.164 and legacy Saudi storage', () => {
  const keys = phoneLookupKeys('0593100100');
  assert.ok(keys.includes('0593100100'));
  assert.ok(keys.includes('+966593100100'));
});

test('standard password min 8; admin min 12', () => {
  assert.equal(passwordMinLength('standard'), 8);
  assert.equal(passwordMinLength('admin'), 12);
  assert.ok(validatePassword('short1'));
  assert.equal(validatePassword('short1234'), null);
  assert.ok(validatePasswordWithPolicy('short1', { policy: 'admin' }));
});

test('whatsapp digits from E.164', () => {
  assert.equal(phoneToWhatsappDigits('+966501234567'), '966501234567');
});

test('normalizePhoneFromBody respects phoneCountry', () => {
  assert.equal(
    normalizePhoneFromBody({ phone: '501234567', phoneCountry: 'AE' }),
    '+971501234567',
  );
});