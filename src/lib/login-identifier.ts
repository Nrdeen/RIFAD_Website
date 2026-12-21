import { normalizePhoneToE164, DEFAULT_PHONE_COUNTRY } from './phone-e164';

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$|^[a-z0-9]{3,32}$/;

export function normalizeUsernameClient(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (s.length < 3 || s.length > 32) return null;
  if (!USERNAME_RE.test(s)) return null;
  if (s.includes('..')) return null;
  return s;
}

export type ClientLoginIdentifierKind = 'username' | 'phone' | 'email';

export function classifyLoginIdentifierInput(rawId: string):
  | { ok: true; kind: ClientLoginIdentifierKind; value: string }
  | { ok: false; message: string } {
  const trimmed = rawId.trim();
  if (!trimmed) return { ok: false, message: 'أدخل بيانات الدخول' };
  if (trimmed.includes('@')) {
    return { ok: true, kind: 'email', value: trimmed };
  }
  const phone =
    normalizePhoneToE164(trimmed) ||
    normalizePhoneToE164(trimmed, DEFAULT_PHONE_COUNTRY);
  if (phone) {
    return { ok: true, kind: 'phone', value: phone };
  }
  const username = normalizeUsernameClient(trimmed);
  if (username) {
    return { ok: true, kind: 'username', value: username };
  }
  return { ok: false, message: 'بيانات الدخول غير صالحة' };
}