import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyOutboundPrivacyGate,
  PrivacyOutboundBlockedError,
} from '../../server/privacy/outboundPrivacyGate';

test('outbound privacy gate redacts Saudi mobile numbers in strings', () => {
  const out = applyOutboundPrivacyGate({ contents: [{ parts: [{ text: 'اتصل 0501234567' }] }] }) as {
    contents: Array<{ parts: Array<{ text: string }> }>;
  };
  assert.match(out.contents[0].parts[0].text, /REDACTED/);
  assert.doesNotMatch(out.contents[0].parts[0].text, /0501234567/);
});

test('outbound privacy gate blocks apiKey fields', () => {
  assert.throws(
    () => applyOutboundPrivacyGate({ apiKey: 'secret' }),
    (e: unknown) => e instanceof PrivacyOutboundBlockedError
  );
});