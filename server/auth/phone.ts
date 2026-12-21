import {
  DEFAULT_PHONE_COUNTRY,
  normalizePhoneToE164,
  normalizeSaudiMobileLocal,
  phoneLookupKeys,
  type CountryCode,
} from '../../src/lib/phone-e164';
import { validatePasswordWithPolicy } from './passwordPolicy';

/** Parse phone to E.164; default country Saudi Arabia (+966). */
export function normalizePhone(
  input: unknown,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY,
): string | null {
  if (typeof input !== 'string' || input.length > 48) return null;
  return normalizePhoneToE164(input.trim(), defaultCountry);
}

/** Back-compat alias — accepts international input; stores/returns E.164 when valid. */
export function normalizeSaudiMobile(input: unknown): string | null {
  return normalizePhone(input, 'SA');
}

export function normalizePhoneFromBody(body: {
  phone?: unknown;
  phoneCountry?: unknown;
}): string | null {
  const country =
    typeof body.phoneCountry === 'string' && body.phoneCountry.length === 2
      ? (body.phoneCountry.toUpperCase() as CountryCode)
      : undefined;
  return normalizePhone(body.phone, country) || normalizeSaudiMobile(body.phone);
}

export { phoneLookupKeys, normalizeSaudiMobileLocal };

/** Buyer/seller password policy (minimum 8 characters for new/changed passwords). */
export function validatePassword(password: unknown, phone?: string): string | null {
  return validatePasswordWithPolicy(password, { policy: 'standard', phone });
}

const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;

export function normalizeEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed.length > 255) return null;
  if (!EMAIL_REGEX.test(trimmed)) return null;
  return trimmed;
}