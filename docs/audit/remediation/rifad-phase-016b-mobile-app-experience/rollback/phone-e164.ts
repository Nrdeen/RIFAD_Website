import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';

export type { CountryCode };

export const DEFAULT_PHONE_COUNTRY: CountryCode = 'SA';

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function toAsciiDigitsPhone(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => {
    const a = ARABIC_INDIC.indexOf(ch);
    if (a !== -1) return String(a);
    return String(EXT_ARABIC_INDIC.indexOf(ch));
  });
}

/** @deprecated Internal — legacy Saudi local 05XXXXXXXX */
export function normalizeSaudiMobileLocal(input: string): string | null {
  let s = toAsciiDigitsPhone(input).replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith('966')) s = s.slice(3);
  if (/^5\d{8}$/.test(s)) s = `0${s}`;
  return /^05\d{8}$/.test(s) ? s : null;
}

/**
 * Parse and validate a phone number; returns E.164 (e.g. +966501234567) or null.
 */
export function normalizePhoneToE164(
  input: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY,
): string | null {
  if (!input || input.length > 48) return null;
  let raw = toAsciiDigitsPhone(input).trim();
  if (!raw) return null;
  if (/[;<>\\'"]/u.test(raw)) return null;
  raw = raw.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(raw)) return null;
  if (raw.startsWith('00')) raw = `+${raw.slice(2)}`;
  if (!raw.startsWith('+') && defaultCountry === 'SA' && /^05\d{8}$/.test(raw)) {
    raw = `+966${raw.slice(1)}`;
  }
  const parsed = raw.startsWith('+')
    ? parsePhoneNumberFromString(raw)
    : parsePhoneNumberFromString(raw, defaultCountry);
  if (!parsed?.isValid()) return null;
  return parsed.number;
}

export function saudiLegacyFromE164(e164: string): string | null {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed?.isValid() || parsed.country !== 'SA') return null;
  const digits = parsed.nationalNumber;
  if (digits.length === 9 && digits.startsWith('5')) return `0${digits}`;
  return null;
}

/** WhatsApp digits (no +) from E.164 or legacy Saudi local. */
export function phoneToWhatsappDigits(phone: string): string {
  const trimmed = phone.trim();
  const e164 =
    trimmed.startsWith('+')
      ? normalizePhoneToE164(trimmed)
      : normalizePhoneToE164(trimmed, DEFAULT_PHONE_COUNTRY);
  if (e164) return e164.replace(/^\+/, '');
  const legacy = normalizeSaudiMobileLocal(trimmed);
  if (legacy) return `966${legacy.slice(1)}`;
  return trimmed.replace(/\D/g, '');
}

/** Candidate DB keys for backward-compatible phone lookup. */
export function phoneLookupKeys(phone: string): string[] {
  const keys = new Set<string>();
  const trimmed = phone.trim();
  if (trimmed) keys.add(trimmed);

  const e164Direct = trimmed.startsWith('+')
    ? normalizePhoneToE164(trimmed)
    : null;
  if (e164Direct) {
    keys.add(e164Direct);
    const leg = saudiLegacyFromE164(e164Direct);
    if (leg) keys.add(leg);
  }

  const fromDefault = normalizePhoneToE164(trimmed, DEFAULT_PHONE_COUNTRY);
  if (fromDefault) {
    keys.add(fromDefault);
    const leg = saudiLegacyFromE164(fromDefault);
    if (leg) keys.add(leg);
  }

  const legacy = normalizeSaudiMobileLocal(trimmed);
  if (legacy) {
    keys.add(legacy);
    const up = normalizePhoneToE164(legacy, 'SA');
    if (up) keys.add(up);
  }

  return [...keys];
}

export function countryCodeToFlag(code: CountryCode): string {
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

export function listPhoneCountries(lang: 'ar' | 'en'): Array<{
  code: CountryCode;
  dial: string;
  name: string;
  nameEn: string;
  flag: string;
}> {
  const display = new Intl.DisplayNames([lang === 'ar' ? 'ar' : 'en'], { type: 'region' });
  const displayEn = new Intl.DisplayNames(['en'], { type: 'region' });
  return getCountries()
    .map((code) => ({
      code,
      dial: `+${getCountryCallingCode(code)}`,
      name: display.of(code) || code,
      nameEn: displayEn.of(code) || code,
      flag: countryCodeToFlag(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang === 'ar' ? 'ar' : 'en'));
}

export function filterPhoneCountries(
  countries: ReturnType<typeof listPhoneCountries>,
  query: string,
): ReturnType<typeof listPhoneCountries> {
  const q = query.trim().toLowerCase();
  if (!q) return countries;
  const dialQ = q.replace(/\s/g, '').replace(/^00/, '+');
  return countries.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.nameEn.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.dial.includes(dialQ) ||
      c.dial.replace('+', '').includes(dialQ.replace('+', '')),
  );
}