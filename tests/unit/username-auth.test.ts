import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyLoginIdentifierInput,
  normalizeUsername,
  resolveLoginIdentifier,
} from '../../server/auth/username';

test('normalizeUsername accepts khaled.admin', () => {
  assert.equal(normalizeUsername('Khaled.Admin'), 'khaled.admin');
});

test('normalizeUsername rejects invalid characters', () => {
  assert.equal(normalizeUsername('bad name'), null);
});

test('resolveLoginIdentifier username channel', () => {
  const r = resolveLoginIdentifier({ username: 'khaled.admin', password: 'x' } as never);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.identifier.kind, 'username');
});

test('resolveLoginIdentifier rejects multiple channels', () => {
  const r = resolveLoginIdentifier({ username: 'a.b', phone: '0501234567' });
  assert.equal(r.ok, false);
});

test('classifyLoginIdentifierInput maps admin portal strings', () => {
  const email = classifyLoginIdentifierInput('admin@mirbah.sa');
  assert.equal(email.ok, true);
  if (email.ok) assert.equal(email.identifier.kind, 'email');
  const phone = classifyLoginIdentifierInput('0501234567');
  assert.equal(phone.ok, true);
  if (phone.ok) assert.equal(phone.identifier.kind, 'phone');
  const u = classifyLoginIdentifierInput('khaled.admin');
  assert.equal(u.ok, true);
  if (u.ok) assert.equal(u.identifier.kind, 'username');
});