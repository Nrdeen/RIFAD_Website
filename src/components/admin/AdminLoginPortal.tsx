import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, LogOut, ShieldAlert, User } from 'lucide-react';
import type { PublicIntegrationsPayload, User as MarketplaceUser } from '../../types/marketplace';
import { ApiError } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { normalizeUsernameClient } from '../../lib/login-identifier';
import { BrandLogo } from '../BrandLogo';
import { TurnstileField } from '../TurnstileField';
import { userRoleLabel } from './AdminShared';

interface AdminLoginPortalProps {
  currentUser: MarketplaceUser | null;
  integrations?: PublicIntegrationsPayload;
  onLogin: (payload: {
    username: string;
    password: string;
    turnstileToken?: string;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onBackToMarketplace: () => void;
  onOpenUserAccount: () => void;
}

const adminLoginFieldCls =
  'w-full h-12 px-3.5 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] text-base sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/70 focus:outline-none focus:border-[#C79A54] focus-visible:ring-2 focus-visible:ring-[#C79A54]/20 transition-colors';

export function AdminLoginPortal({
  currentUser,
  integrations: integrationsFromBootstrap,
  onLogin,
  onLogout,
  onBackToMarketplace,
  onOpenUserAccount,
}: AdminLoginPortalProps) {
  const { isEn, dir } = useI18n();
  const [integrations, setIntegrations] = useState<PublicIntegrationsPayload | undefined>(
    integrationsFromBootstrap
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    setIntegrations(integrationsFromBootstrap);
  }, [integrationsFromBootstrap]);

  useEffect(() => {
    if (integrations?.turnstile?.siteKey) return;
    let cancelled = false;
    fetch('/api/v1/integrations/public', { credentials: 'include', headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!cancelled && payload) setIntegrations(payload as PublicIntegrationsPayload);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [integrations?.turnstile?.siteKey]);

  const turnstileCfg = integrations?.turnstile;
  const showTurnstile = Boolean(turnstileCfg?.enabled && turnstileCfg?.siteKey);
  const turnstileRequired = Boolean(showTurnstile && turnstileCfg?.enforceOnAuth);
  const turnstileSiteKey = turnstileCfg?.siteKey || '';

  const resetTurnstile = useCallback(() => {
    setTurnstileToken(null);
    setTurnstileResetKey((k) => k + 1);
  }, []);

  const onTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const genericLoginError = isEn
    ? 'Invalid username or password.'
    : 'اسم المستخدم أو كلمة المرور غير صحيحة';

  const failWithTurnstileRetry = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.code === 'turnstile_failed') {
      resetTurnstile();
      setError(
        err.message ||
          (isEn ? 'Security verification failed. Please try again.' : 'فشل التحقق الأمني. أعد المحاولة.')
      );
      return;
    }
    setError(
      err instanceof ApiError
        ? err.message
        : (err as { message?: string })?.message || fallback
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    const normalizedUsername = normalizeUsernameClient(username);
    if (!normalizedUsername) {
      setError(isEn ? 'Enter a valid admin username.' : 'أدخل اسم مستخدم صالحاً');
      return;
    }
    if (!password) {
      setError(isEn ? 'Enter your password.' : 'أدخل كلمة المرور');
      return;
    }
    if (turnstileRequired && !turnstileToken) {
      setError(
        isEn
          ? 'Complete the security check before signing in.'
          : 'أكمل التحقق الأمني قبل تسجيل الدخول.'
      );
      return;
    }

    setBusy(true);
    try {
      const ts = turnstileToken || undefined;
      await onLogin({ username: normalizedUsername, password, turnstileToken: ts });
      setPassword('');
      resetTurnstile();
    } catch (err: unknown) {
      failWithTurnstileRetry(err, genericLoginError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      dir={dir}
      aria-label={isEn ? 'Admin sign in' : 'تسجيل دخول الإدارة'}
      className="min-h-[100dvh] h-full overflow-y-auto w-full py-4 sm:py-12 px-3.5 sm:px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:pb-12 bg-[#F6F1E8] dark:bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col items-center justify-center transition-colors"
    >
      <div className="w-full max-w-[464px] space-y-3 sm:space-y-4 my-auto">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs sm:text-sm font-semibold text-[#6B5A48] dark:text-[var(--color-muted)] hover:text-[#4E3B29] dark:hover:text-[#E6C891] transition-colors cursor-pointer"
          >
            <ArrowRight size={15} className="ltr:rotate-180" aria-hidden="true" />
            <span>{isEn ? 'Back to home' : 'العودة إلى الرئيسية'}</span>
          </button>
        </div>

        <div className="w-full bg-white dark:bg-[var(--color-surface)] rounded-2xl border border-[#DFD4C2] dark:border-[#423222] shadow-[0_14px_38px_-18px_rgba(78,59,41,0.18)] dark:shadow-[0_18px_44px_-16px_rgba(0,0,0,0.52)] p-4 sm:p-8 space-y-4 sm:space-y-5">
          <div className="space-y-1.5 sm:space-y-2 text-center">
            <div className="flex justify-center pb-0.5 sm:pb-1">
              <span className="rifad-auth-brand-mark inline-flex w-[min(100%,148px)] max-w-[148px] sm:w-[min(100%,176px)] sm:max-w-[176px] shrink-0 items-center justify-center">
                <BrandLogo
                  variant="auth"
                  surface="auto"
                  loading="eager"
                  decorative={false}
                  className="h-auto w-full max-h-[40px] sm:max-h-[46px] object-contain"
                />
              </span>
            </div>
            <h1 className="font-display text-[21px] sm:text-[26px] font-extrabold text-[#4E3B29] dark:text-[var(--color-ink)] tracking-tight leading-snug">
              {isEn ? 'Admin sign in' : 'تسجيل دخول المشرف'}
            </h1>
            <p className="text-[12.5px] sm:text-sm text-[var(--color-muted)] leading-relaxed max-w-[36ch] mx-auto">
              {isEn
                ? 'Enter your administrator username and password to access the Rifad admin dashboard.'
                : 'أدخل اسم المستخدم وكلمة مرور المشرف للمتابعة إلى لوحة إدارة رِفاد'}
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

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-portal-username"
                  className="block text-[12px] font-bold text-[var(--color-ink)]"
                >
                  {isEn ? 'Username' : 'اسم المستخدم'}
                </label>
                <div
                  dir="ltr"
                  className="flex h-12 items-center gap-2.5 px-3.5 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] focus-within:border-[#C79A54] focus-within:ring-2 focus-within:ring-[#C79A54]/20 transition-colors"
                >
                  <User
                    size={15}
                    className="shrink-0 text-[var(--color-muted)] pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-portal-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    placeholder={isEn ? 'khaled.admin' : 'khaled.admin'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="flex-1 min-w-0 h-full bg-transparent text-base sm:text-sm text-[var(--color-ink)] text-left placeholder:text-[var(--color-muted)]/70 focus:outline-none"
                  />
                </div>
              </div>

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
                    placeholder={
                      isEn ? '12+ characters minimum (admin)' : '12 حرفاً على الأقل (مشرف)'
                    }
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

              {showTurnstile ? (
                <TurnstileField
                  siteKey={turnstileSiteKey}
                  resetKey={turnstileResetKey}
                  onToken={onTurnstileToken}
                  onExpire={resetTurnstile}
                  onError={resetTurnstile}
                />
              ) : null}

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