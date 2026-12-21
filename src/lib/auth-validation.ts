import {
  DEFAULT_PHONE_COUNTRY,
  normalizePhoneToE164,
  normalizeSaudiMobileLocal,
  type CountryCode,
} from './phone-e164';

export { DEFAULT_PHONE_COUNTRY, normalizePhoneToE164, normalizeSaudiMobileLocal };
export type { CountryCode };

/** @deprecated Use normalizePhoneToE164 — kept for imports during migration. */
export function normalizeSaudiMobileClient(
  input: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY,
): string | null {
  return normalizePhoneToE164(input, defaultCountry);
}

const COMMON_PASSWORDS = new Set([
  'password12',
  'password123',
  '1234567890',
  '12345678910',
  '0123456789',
  'qwertyuiop',
  'iloveyou12',
  '0500000000',
  '0555555555',
  'abcdefghij',
  'passw0rd123',
  'admin12345',
  'welcome123',
  'letmein123',
]);

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => {
    const a = ARABIC_INDIC.indexOf(ch);
    if (a !== -1) return String(a);
    return String(EXT_ARABIC_INDIC.indexOf(ch));
  });
}

const MIN_NEW_PASSWORD = 8;

/** Administrator / staff passwords: minimum 12 characters always. */
export function validateAdminPasswordClient(password: string, phone?: string): string | null {
  const min = 12;
  if (typeof password !== 'string' || !password) return 'كلمة المرور مطلوبة';
  const length = [...password].length;
  if (length < min) {
    return 'كلمة المرور يجب ألا تقل عن 12 حرفاً';
  }
  if (length > 128) return 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً)';
  if (/^(.)\1+$/u.test(password)) return 'كلمة المرور ضعيفة جداً';
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'كلمة المرور شائعة وسهلة التخمين';
  }
  if (phone && (password === phone || toAsciiDigits(password) === phone)) {
    return 'لا يمكن أن تكون كلمة المرور هي رقم الجوال';
  }
  return null;
}

export function validatePasswordClient(password: string, phone?: string): string | null {
  if (typeof password !== 'string' || !password) return 'كلمة المرور مطلوبة';
  const length = [...password].length;
  if (length < MIN_NEW_PASSWORD) return 'كلمة المرور يجب ألا تقل عن 8 أحرف';
  if (length > 128) return 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً)';
  if (/^(.)\1+$/u.test(password)) return 'كلمة المرور ضعيفة جداً';
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'كلمة المرور شائعة وسهلة التخمين';
  }
  if (phone && (password === phone || toAsciiDigits(password) === phone)) {
    return 'لا يمكن أن تكون كلمة المرور هي رقم الجوال';
  }
  return null;
}

export function passwordMinLengthClientMessage(isEn: boolean): string {
  return isEn ? 'At least 8 characters' : '8 أحرف على الأقل';
}