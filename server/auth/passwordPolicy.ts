/**
 * Password policy helpers.
 *
 * Standard (buyers/sellers): minimum 8 characters for new/changed passwords (login still accepts existing hashes).
 * Administrator (local dev exception): minimum 8 characters when NODE_ENV !== 'production'.
 * See docs/audit/remediation/rifad-phase-013a-username-auth/admin-password-policy-local-dev-exception.md
 */

export type PasswordPolicy = 'standard' | 'admin';

const COMMON = new Set([
  'password12',
  'password123',
  'password1234',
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
  'saudiarabia1',
  'merbah123456',
  'mirbah123456',
  'qazwsxedcrfv',
  'asdfghjkl123',
  'password',
  '12345678',
  'admin123',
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

/** Minimum length for the given policy in the current runtime environment. */
export function passwordMinLength(policy: PasswordPolicy): number {
  if (policy === 'standard') return 8;
  return 12;
}

export function isAdminLocalDevPasswordException(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export function validatePasswordWithPolicy(
  password: unknown,
  opts: { policy?: PasswordPolicy; phone?: string } = {}
): string | null {
  const policy = opts.policy ?? 'standard';
  const phone = opts.phone;
  if (typeof password !== 'string') return 'كلمة المرور مطلوبة';
  if (!password) return 'كلمة المرور مطلوبة';
  const length = [...password].length;
  const min = passwordMinLength(policy);
  if (length < min) {
    return min === 8
      ? 'كلمة المرور يجب ألا تقل عن 8 أحرف'
      : policy === 'standard'
        ? 'كلمة المرور يجب ألا تقل عن 8 أحرف'
        : 'كلمة المرور يجب ألا تقل عن 12 حرفاً';
  }
  if (length > 128) return 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً)';
  if (/^(.)\1+$/u.test(password)) return 'كلمة المرور ضعيفة جداً';
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return 'كلمة المرور شائعة وسهلة التخمين';
  if (phone && (password === phone || toAsciiDigits(password) === phone)) {
    return 'لا يمكن أن تكون كلمة المرور هي رقم الجوال';
  }
  return null;
}