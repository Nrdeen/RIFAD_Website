/** Unified copy for registration outcomes (SEC-ENUM-01). Must not reveal whether the phone/email already exists. */
export const REGISTER_ACK_MESSAGE =
  'تم استلام طلب التسجيل. إذا كان الرقم أو البريد مسجلاً مسبقاً يمكنك تسجيل الدخول، وإلا راجع البيانات وأعد المحاولة.';

/** HTTP status for conflicts and ambiguous outcomes — distinct from 201 success but not 409. */
export const REGISTER_CONFLICT_HTTP_STATUS = 202;