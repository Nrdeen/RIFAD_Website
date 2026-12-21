import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../src/lib/api';
import { formatNewsletterAdminError } from '../../src/components/admin/marai/newsletter/newsletterAdminErrors';

test('formatNewsletterAdminError never returns raw Failed to fetch', () => {
  const en = formatNewsletterAdminError(new TypeError('Failed to fetch'), true);
  assert.match(en, /server|connection/i);
  assert.doesNotMatch(en, /Failed to fetch/);
  const ar = formatNewsletterAdminError(new TypeError('Failed to fetch'), false);
  assert.match(ar, /الخادم|الاتصال/);
});

test('formatNewsletterAdminError maps ApiError codes', () => {
  assert.match(formatNewsletterAdminError(new ApiError('x', 401, 'unauthenticated'), true), /session/i);
  assert.match(formatNewsletterAdminError(new ApiError('x', 0, 'network_error'), false), /الخادم/);
});