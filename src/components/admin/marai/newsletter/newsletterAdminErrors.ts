import { ApiError } from '../../../../lib/api';

/** Maps API/network failures to admin-facing AR/EN copy (never raw "Failed to fetch"). */
export function formatNewsletterAdminError(err: unknown, isEn: boolean): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.code === 'unauthenticated') {
      return isEn ? 'Your session expired. Sign in again from the admin portal.' : 'انتهت الجلسة. سجّل الدخول من بوابة الإدارة مجدداً.';
    }
    if (err.status === 403 || err.code === 'admin_forbidden') {
      return isEn ? 'Your admin role cannot access newsletter management.' : 'دورك الإداري لا يسمح بإدارة النشرة البريدية.';
    }
    if (err.status === 503 || err.code === 'provider_unavailable') {
      return isEn ? 'Email provider is not available in this environment.' : 'مزود البريد غير متاح في هذه البيئة.';
    }
    if (err.code === 'network_error' || err.status === 0) {
      return isEn
        ? 'Could not reach the server. Check your connection and use Refresh.'
        : 'تعذّر الوصول إلى الخادم. تحقق من الاتصال ثم اضغط تحديث.';
    }
    return err.message;
  }
  if (err instanceof Error && /failed to fetch|networkerror|load failed/i.test(err.message)) {
    return isEn
      ? 'Could not reach the server. Check your connection and use Refresh.'
      : 'تعذّر الوصول إلى الخادم. تحقق من الاتصال ثم اضغط تحديث.';
  }
  return isEn ? 'Could not load newsletter data.' : 'تعذر تحميل بيانات النشرة البريدية.';
}