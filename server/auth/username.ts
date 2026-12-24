import { normalizePhone, normalizeSaudiMobile } from './phone';

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$|^[a-z0-9]{3,32}$/;

/** Normalizes admin/login usernames (lowercase, validated). */
export function normalizeUsername(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim().toLowerCase();
  if (s.length < 3 || s.length > 32) return null;
  if (!USERNAME_RE.test(s)) return null;
  if (s.includes('..')) return null;
  return s;
}

export type LoginIdentifierKind = 'username' | 'phone' | 'email';

export interface ResolvedLoginIdentifier {
  kind: LoginIdentifierKind;
  /** Normalized phone, lowercased email, or normalized username. */
  value: string;
}

export type LoginIdentifierResolution =
  | { ok: true; identifier: ResolvedLoginIdentifier }
  | { ok: false; code: string; message: string };

/**
 * Resolves exactly one login channel from an auth request body.
 * Preserves legacy behavior: email when email provided without phone; else phone when valid mobile.
 */
export function resolveLoginIdentifier(body: {
  username?: unknown;
  phone?: unknown;
  email?: unknown;
}): LoginIdentifierResolution {
  const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';

  const channels = [
    Boolean(rawUsername),
    Boolean(rawEmail),
    Boolean(rawPhone),
  ].filter(Boolean).length;
  if (channels > 1) {
    return {
      ok: false,
      code: 'ambiguous_identifier',
      message: 'استخدم طريقة دخول واحدة فقط: اسم المستخدم أو الجوال أو البريد',
    };
  }

  if (rawUsername) {
    const username = normalizeUsername(rawUsername);
    if (!username) {
      return { ok: false, code: 'invalid_username', message: 'اسم المستخدم غير صالح' };
    }
    return { ok: true, identifier: { kind: 'username', value: username } };
  }

  if (rawEmail) {
    return { ok: true, identifier: { kind: 'email', value: rawEmail } };
  }

  if (rawPhone) {
    const phone =
      normalizePhone(rawPhone) ||
      normalizeSaudiMobile(rawPhone);
    if (!phone) {
      return { ok: false, code: 'invalid_phone', message: 'رقم الجوال غير صالح' };
    }
    return { ok: true, identifier: { kind: 'phone', value: phone } };
  }

  return { ok: false, code: 'missing_identifier', message: 'أدخل اسم المستخدم أو الجوال أو البريد الإلكتروني' };
}

/** Admin portal accepts username only (no email/phone channels). */
export function resolveAdminPortalLoginIdentifier(body: {
  username?: unknown;
  phone?: unknown;
  email?: unknown;
}): LoginIdentifierResolution {
  const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (rawEmail || rawPhone) {
    return { ok: false, code: 'admin_username_only', message: 'أدخل اسم المستخدم' };
  }
  const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
  if (!rawUsername) {
    return { ok: false, code: 'missing_identifier', message: 'أدخل اسم المستخدم' };
  }
  const username = normalizeUsername(rawUsername);
  if (!username) {
    return { ok: false, code: 'invalid_username', message: 'اسم المستخدم غير صالح' };
  }
  return { ok: true, identifier: { kind: 'username', value: username } };
}

/** Classify a single identifier string from admin UI (no separate username field yet). */
export function classifyLoginIdentifierInput(rawId: string): LoginIdentifierResolution {
  const trimmed = rawId.trim();
  if (!trimmed) {
    return { ok: false, code: 'missing_identifier', message: 'أدخل بيانات الدخول' };
  }
  if (trimmed.includes('@')) {
    return { ok: true, identifier: { kind: 'email', value: trimmed } };
  }
  const phone = normalizePhone(trimmed) || normalizeSaudiMobile(trimmed);
  if (phone) {
    return { ok: true, identifier: { kind: 'phone', value: phone } };
  }
  const username = normalizeUsername(trimmed);
  if (username) {
    return { ok: true, identifier: { kind: 'username', value: username } };
  }
  return { ok: false, code: 'invalid_identifier', message: 'بيانات الدخول غير صالحة' };
}