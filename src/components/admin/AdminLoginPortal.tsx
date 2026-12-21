import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, LogOut, Mail, ShieldAlert } from 'lucide-react';
import type { User } from '../../types/marketplace';
import {
  DEFAULT_PHONE_COUNTRY,
  normalizeSaudiMobileClient,
  type CountryCode,
} from '../../lib/auth-validation';
import { useI18n } from '../../lib/i18n';
import { classifyLoginIdentifierInput } from '../../lib/login-identifier';
import { BrandLogo } from '../BrandLogo';
import { IntlPhoneField } from '../IntlPhoneField';
import { userRoleLabel } from './AdminShared';

interface AdminLoginPortalProps {
  currentUser: User | null;
  onLogin: (payload: {
    username?: string;
    phone?: string;
    email?: string;
    password: string;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onBackToMarketplace: () => void;
  onOpenUserAccount: () => void;
}

const adminLoginFieldCls =
  'w-full h-12 px-3.5 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] text-base sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/70 focus:outline-none focus:border-[#C79A54] focus-visible:ring-2 focus-visible:ring-[#C79A54]/20 transition-colors';

export function AdminLoginPortal({
  currentUser,
  onLogin,
  onLogout,
  onBackToMarketplace,
  onOpenUserAccount,
}: AdminLoginPortalProps) {
  const { isEn, dir } = useI18n();
  const [loginViaEmail, setLoginViaEmail] = useState(false);
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [phone, setPhone] = useState('');
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    if (loginViaEmail) {
      const rawId = emailOrUsername.trim();
      if (!rawId) {
        setError(
          isEn
            ? 'Enter your email address or username.'
            : 'أدخل البريد الإلكتروني أو اسم المستخدم'
        );
        return;
      }
      if (!password) {
        setError(isEn ? 'Enter your password.' : 'أدخل كلمة المرور');
        return;
      }
      const classified = classifyLoginIdentifierInput(rawId);
      if (!classified.ok) {
        setError(classified.message);
        return;
      }
      setBusy(true);
      try {
        const payload =
          classified.kind === 'email'
            ? { email: classified.value, password }
            : classified.kind === 'phone'
              ? { phone: classified.value, password }
              : { username: classified.value, password };
        await onLogin(payload);
        setPassword('');
      } catch (err: any) {
        setError(
          err?.message ||
            (isEn
              ? 'Invalid credentials or insufficient admin permissions.'
              : 'بيانات الدخول غير صحيحة أو لا تملك صلاحية الوصول')
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    const cleanedPhone = normalizeSaudiMobileClient(phone, phoneCountry);
    if (!cleanedPhone) {
      setError(
        isEn
          ? 'Enter a valid mobile number with the correct country code.'
          : 'أدخل رقم جوال صحيحاً مع رمز الدولة المناسب'
      );
      return;
    }
    if (!password) {
      setError(isEn ? 'Enter your password.' : 'أدخل كلمة المرور');
      return;
    }

    setBusy(true);
    try {
      await onLogin({ phone: cleanedPhone, password });
      setPassword('');
    } catch (err: any) {
      setError(
        err?.message ||
          (isEn
            ? 'Invalid credentials or insufficient admin permissions.'
            : 'بيانات الدخول غير صحيحة أو لا تملك صلاحية الوصول')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      dir={dir}
      aria-label={isEn ? 'Admin sign in' : 'تسجيل دخول الإدارة'}
      className="min-h-[100dvh] h-full overflow-y-auto w-full py-6 sm:py-12 px-4 sm:px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:pb-12 bg-[#F6F1E8] dark:bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col items-center justify-center transition-colors"
    >
      <div className="w-full max-w-[464px] space-y-4 my-auto">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#6B5A48] dark:text-[var(--color-muted)] hover:text-[#4E3B29] dark:hover:text-[#E6C891] transition-colors cursor-pointer"
          >
            <ArrowRight size={15} className="ltr:rotate-180" aria-hidden="true" />
            <span>{isEn ? 'Back to home' : 'العودة إلى الرئيسية'}</span>
          </button>
        </div>

        {/* Single-Elevation Clean Global Auth Card — identical to regular login */}
        <div className="w-full bg-white dark:bg-[var(--color-surface)] rounded-2xl border border-[#DFD4C2] dark:border-[#423222] shadow-[0_14px_38px_-18px_rgba(78,59,41,0.18)] dark:shadow-[0_18px_44px_-16px_rgba(0,0,0,0.52)] p-5 sm:p-8 space-y-5">
          {/* Clean Balanced Brand Header */}
          <div className="space-y-2 text-center">
            <div className="flex justify-center pb-1">
              <span className="rifad-auth-brand-mark inline-flex w-[min(100%,176px)] max-w-[176px] shrink-0 items-center justify-center">
                <BrandLogo
                  variant="auth"
                  surface="auto"
                  loading="eager"
                  decorative={false}
                  className="h-auto w-full max-h-[46px] object-contain"
                />
              </span>
            </div>
            <h1 className="font-display text-[24px] sm:text-[26px] font-extrabold text-[#4E3B29] dark:text-[var(--color-ink)] tracking-tight leading-snug">
              {isEn ? 'Admin sign in' : 'تسجيل دخول المشرف'}
            </h1>
            <p className="text-[13px] sm:text-sm text-[var(--color-muted)] leading-relaxed max-w-[36ch] mx-auto">
              {isEn
                ? 'Enter your authorized mobile number, email, or username to access the admin dashboard'
                : 'أدخل رقم جوالك أو بريدك الإلكتروني للمتابعة إلى لوحة إدارة رِفاد'}
            </p>
          </div>

          {currentUser && currentUser.role !== 'admin' ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#F0B6B6] bg-[#FCEAEA] dark:bg-red-950/40 dark:border-red-900/60 p-4 flex items-start gap-3">
                <ShieldAlert
                  size={20}
                  className="text-[#B42318] dark:text-red-300 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1 text-sm">
                  <p className="font-bold text-[#B42318] dark:text-red-200">
                    {isEn
                      ? 'This account does not have admin access'
                      : 'هذا الحساب لا يملك صلاحية الإدارة'}
                  </p>
                  <p className="text-xs text-[#B42318]/85 dark:text-red-200/80 leading-relaxed">
                    {isEn ? (
                      <>
                        You are currently signed in as <strong>{currentUser.name}</strong> (
                        {userRoleLabel(currentUser.role)}). Admin portal access is restricted to
                        authorized administrator accounts.
                      </>
                    ) : (
                      <>
                        أنت مسجل الدخول حالياً باسم <strong>{currentUser.name}</strong> (
                        {userRoleLabel(currentUser.role)}). الدخول إلى بوابة الإدارة متاح لحسابات
                        المشرفين المصرح لهم فقط.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex w-full h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E3B29] hover:bg-[#3F2F20] dark:bg-[#C79A54] dark:hover:bg-[#D5A964] dark:text-[#1A140D] px-4 text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54]"
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Sign out and use an admin account'
                      : 'تسجيل الخروج والدخول بحساب إداري'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenUserAccount}
                  className="w-full h-11 px-4 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] hover:border-[#C79A54] hover:bg-[#FAF8F4] dark:hover:bg-[#2C2117] text-[var(--color-ink)] text-sm font-semibold cursor-pointer transition-colors"
                >
                  {isEn ? 'Go to my account' : 'الانتقال إلى حسابي الشخصي'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <p
                  role="alert"
                  className="rounded-2xl border border-[#F0B6B6] bg-[#FCEAEA] px-3.5 py-3 text-[12px] sm:text-[13px] font-semibold leading-relaxed text-[#B42318] dark:bg-red-950/40 dark:border-red-900/60 dark:text-red-300"
                >
                  {error}
                </p>
              )}

              {/* Unified Segmented Selector — identical to regular login */}
              <div className="space-y-3">
                <div
                  role="tablist"
                  aria-label={isEn ? 'Sign-in method' : 'طريقة تسجيل الدخول'}
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#2C2117] border border-[var(--color-border)]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!loginViaEmail}
                    onClick={() => {
                      if (!loginViaEmail) return;
                      setLoginViaEmail(false);
                      setError('');
                    }}
                    className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      !loginViaEmail
                        ? 'bg-white dark:bg-[#3A2B1D] text-[#4E3B29] dark:text-[#F6EFE4] border border-[#E2D6C5] dark:border-[#C79A54]/40 shadow-[0_1px_3px_rgba(78,59,41,0.08)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] border border-transparent'
                    }`}
                  >
                    {isEn ? 'Mobile number' : 'رقم الجوال'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginViaEmail}
                    onClick={() => {
                      if (loginViaEmail) return;
                      setLoginViaEmail(true);
                      setError('');
                    }}
                    className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      loginViaEmail
                        ? 'bg-white dark:bg-[#3A2B1D] text-[#4E3B29] dark:text-[#F6EFE4] border border-[#E2D6C5] dark:border-[#C79A54]/40 shadow-[0_1px_3px_rgba(78,59,41,0.08)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] border border-transparent'
                    }`}
                  >
                    {isEn ? 'Email / Username' : 'البريد الإلكتروني'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={loginViaEmail ? 'admin-portal-email' : 'admin-portal-phone'}
                    className="block text-[12px] font-bold text-[var(--color-ink)]"
                  >
                    {loginViaEmail
                      ? isEn
                        ? 'Email or username'
                        : 'البريد الإلكتروني أو اسم المستخدم'
                      : isEn
                        ? 'Mobile number'
                        : 'رقم الجوال'}
                  </label>
                  {loginViaEmail ? (
                    <div
                      dir="ltr"
                      className="flex h-12 items-center gap-2.5 px-3.5 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] focus-within:border-[#C79A54] focus-within:ring-2 focus-within:ring-[#C79A54]/20 transition-colors"
                    >
                      <Mail
                        size={15}
                        className="shrink-0 text-[var(--color-muted)] pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-portal-email"
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        placeholder="admin@souq.sa"
                        value={emailOrUsername}
                        onChange={(e) => setEmailOrUsername(e.target.value)}
                        required
                        className="flex-1 min-w-0 h-full bg-transparent text-base sm:text-sm text-[var(--color-ink)] text-left placeholder:text-[var(--color-muted)]/70 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <>
                      <IntlPhoneField
                        id="admin-portal-phone"
                        value={phone}
                        onChange={setPhone}
                        country={phoneCountry}
                        onCountryChange={setPhoneCountry}
                        autoComplete="tel"
                        ariaLabel={isEn ? 'Mobile number' : 'رقم الجوال'}
                        describedBy="admin-portal-phone-hint"
                        required
                      />
                      <p id="admin-portal-phone-hint" className="sr-only">
                        {isEn ? 'Enter your admin mobile number' : 'أدخل رقم الجوال المسجل'}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Password Input — identical to regular login */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-portal-password"
                    className="text-[12px] font-bold text-[var(--color-ink)]"
                  >
                    {isEn ? 'Password' : 'كلمة المرور'}
                  </label>
                </div>
                <div className="relative">
                  <Lock
                    size={15}
                    className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-portal-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={isEn ? 'Enter your password' : 'أدخل كلمة المرور'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${adminLoginFieldCls} ps-10 pe-12`}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[#2F2418] transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Primary Submit Button — identical to regular login */}
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E3B29] hover:bg-[#3F2F20] dark:bg-[#C79A54] dark:hover:bg-[#D5A964] dark:text-[#1A140D] px-4 text-sm font-bold text-white transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54]"
              >
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                <span>
                  {busy
                    ? isEn
                      ? 'Verifying access...'
                      : 'جاري التحقق من الصلاحية...'
                    : isEn
                      ? 'Sign in'
                      : 'تسجيل الدخول'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
