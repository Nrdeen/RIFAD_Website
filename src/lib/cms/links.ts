/**
 * Safe route registry for CMS-managed links. Internal destinations must match a registered public
 * route; external links must be https; UI actions come from a fixed allowlist. Anything else is rejected.
 */

export interface CmsRouteDef {
  path: string;
  labelAr: string;
  labelEn: string;
  /** Query keys the CMS may attach (listing filters). */
  query?: readonly string[];
  /** Hash anchors that exist on the page. */
  hashes?: readonly string[];
  /** Page requires sign-in; links are allowed because the app still enforces authentication. */
  requiresAuth?: boolean;
}

const LISTING_QUERY_KEYS = [
  'q',
  'category',
  'subCategory',
  'breed',
  'region',
  'city',
  'minPrice',
  'maxPrice',
  'sex',
  'verified',
  'vaccinated',
  'negotiable',
  'offers',
  'sort',
] as const;

export const OCCASION_SLUGS = ['ramadan-eid', 'aqiqa', 'hospitality', 'breeding-sires'] as const;

export const CMS_ROUTE_REGISTRY: readonly CmsRouteDef[] = [
  { path: '/', labelAr: 'الرئيسية', labelEn: 'Home', hashes: ['ilan-vitrini'] },
  { path: '/listings', labelAr: 'سوق الإعلانات', labelEn: 'Marketplace listings', query: LISTING_QUERY_KEYS },
  { path: '/breeds', labelAr: 'السلالات ومؤشر الأسعار', labelEn: 'Breeds & price index' },
  { path: '/breeders', labelAr: 'دليل المربين', labelEn: 'Breeders directory' },
  { path: '/services', labelAr: 'الخدمات والأدوات', labelEn: 'Services & tools', hashes: ['service-request'] },
  { path: '/pricing', labelAr: 'باقاتنا', labelEn: 'Pricing & plans' },
  { path: '/commission', labelAr: 'العمولة والسداد', labelEn: 'Commission & payment' },
  { path: '/weights', labelAr: 'حاسبة الوزن', labelEn: 'Weight calculator' },
  { path: '/gestation-calculator', labelAr: 'حاسبة الحمل والولادة', labelEn: 'Gestation calculator' },
  { path: '/feast', labelAr: 'حاسبة الولائم', labelEn: 'Feast calculator' },
  { path: '/transport-calculator', labelAr: 'حاسبة النقل', labelEn: 'Transport calculator' },
  { path: '/feed-calculator', labelAr: 'مخطط الأعلاف', labelEn: 'Feed planner' },
  { path: '/occasions', labelAr: 'ركن المناسبات', labelEn: 'Occasions' },
  ...OCCASION_SLUGS.map((slug) => ({
    path: `/occasions/${slug}`,
    labelAr: `مناسبة: ${slug}`,
    labelEn: `Occasion: ${slug}`,
  })),
  { path: '/how', labelAr: 'كيف يعمل السوق', labelEn: 'How it works' },
  { path: '/help', labelAr: 'مركز المساعدة', labelEn: 'Help center' },
  { path: '/about', labelAr: 'عن رِفاد', labelEn: 'About', hashes: ['about-faq'] },
  { path: '/rules', labelAr: 'شروط النشر', labelEn: 'Listing rules' },
  { path: '/privacy', labelAr: 'سياسة الخصوصية', labelEn: 'Privacy policy' },
  { path: '/terms', labelAr: 'الشروط والأحكام', labelEn: 'Terms of use' },
  { path: '/contact', labelAr: 'تواصل معنا', labelEn: 'Contact us' },
  { path: '/add', labelAr: 'أضف إعلانك', labelEn: 'Post a listing', requiresAuth: true },
  { path: '/login', labelAr: 'تسجيل الدخول', labelEn: 'Sign in' },
  { path: '/register', labelAr: 'إنشاء حساب', labelEn: 'Create account' },
  { path: '/profile', labelAr: 'حسابي', labelEn: 'My account', requiresAuth: true },
  { path: '/dashboard', labelAr: 'لوحة الحساب', labelEn: 'Account dashboard', requiresAuth: true },
  { path: '/messages', labelAr: 'الرسائل', labelEn: 'Messages', requiresAuth: true },
];

const ROUTE_BY_PATH = new Map(CMS_ROUTE_REGISTRY.map((r) => [r.path, r]));

export const CMS_LINK_ACTIONS = [
  'promo-offer',
  'browse-sheep',
  'browse-camels',
  'explore-breeds',
  'add-listing',
  'how-it-works',
] as const;

export type CmsLinkAction = (typeof CMS_LINK_ACTIONS)[number];

export const CMS_LINK_ACTION_LABELS: Record<CmsLinkAction, { ar: string; en: string }> = {
  'promo-offer': { ar: 'نافذة تفاصيل العرض الترويجي', en: 'Promotional offer details dialog' },
  'browse-sheep': { ar: 'تصفح فئة الأغنام', en: 'Browse the sheep category' },
  'browse-camels': { ar: 'تصفح فئة الإبل', en: 'Browse the camels category' },
  'explore-breeds': { ar: 'استكشاف السلالات', en: 'Explore breeds' },
  'add-listing': { ar: 'إضافة إعلان', en: 'Post a listing' },
  'how-it-works': { ar: 'كيف يعمل رِفاد', en: 'How RIFAD works' },
};

/** Public page view keys that announcements and notices may target. */
export const CMS_PUBLIC_PAGE_KEYS = [
  'home',
  'listings',
  'detail',
  'add',
  'services',
  'breeds',
  'breeders',
  'pricing',
  'commission',
  'weights',
  'gestation',
  'feast',
  'transport',
  'feed',
  'occasions',
  'how',
  'help',
  'about',
  'rules',
  'privacy',
  'terms',
  'contact',
  'seller',
  'dashboard',
  'messages',
  'login',
] as const;

export type CmsLinkCheck =
  | { ok: true; value: string }
  | { ok: false; error: string };

const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const BLOCKED_PATH_RE = /^\/(admin|nasl-secure-admin|api|ws|src|server|data|uploads|node_modules)(\/|$)/i;

export interface LinkPolicy {
  allowEmpty?: boolean;
  allowExternal?: boolean;
  allowActions?: readonly CmsLinkAction[] | 'all';
}

export function validateLinkTarget(raw: unknown, policy: LinkPolicy = {}): CmsLinkCheck {
  const allowEmpty = policy.allowEmpty ?? true;
  const allowExternal = policy.allowExternal ?? true;
  if (raw === undefined || raw === null) {
    return allowEmpty ? { ok: true, value: '' } : { ok: false, error: 'الوجهة مطلوبة' };
  }
  if (typeof raw !== 'string') return { ok: false, error: 'صيغة الوجهة غير صالحة' };
  const value = raw.trim();
  if (!value) return allowEmpty ? { ok: true, value: '' } : { ok: false, error: 'الوجهة مطلوبة' };
  if (value.length > 500 || CONTROL_RE.test(value)) return { ok: false, error: 'الوجهة طويلة أو تحتوي رموزاً غير مسموحة' };

  if (value.startsWith('action:')) {
    const action = value.slice(7) as CmsLinkAction;
    const allowed = policy.allowActions === 'all' ? CMS_LINK_ACTIONS : policy.allowActions || [];
    if (!(allowed as readonly string[]).includes(action)) {
      return { ok: false, error: 'إجراء غير مسموح في هذا الحقل' };
    }
    return { ok: true, value: `action:${action}` };
  }

  if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) {
    let url: URL;
    try {
      url = new URL(value, 'https://internal.invalid');
    } catch {
      return { ok: false, error: 'رابط داخلي غير صالح' };
    }
    if (url.origin !== 'https://internal.invalid') return { ok: false, error: 'رابط داخلي غير صالح' };
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    if (BLOCKED_PATH_RE.test(pathname)) return { ok: false, error: 'لا يمكن الربط بمسارات الإدارة أو النظام' };
    const route = ROUTE_BY_PATH.get(pathname);
    if (!route) return { ok: false, error: 'المسار الداخلي غير مسجل ضمن صفحات الموقع العامة' };
    const params = new URLSearchParams();
    for (const [key, val] of url.searchParams.entries()) {
      if (!route.query?.includes(key)) return { ok: false, error: `معامل غير مسموح: ${key}` };
      if (val.length > 80 || CONTROL_RE.test(val)) return { ok: false, error: 'قيمة معامل غير صالحة' };
      params.set(key, val);
    }
    let hash = '';
    if (url.hash) {
      const anchor = url.hash.slice(1);
      if (!route.hashes?.includes(anchor)) return { ok: false, error: 'رابط القسم غير مسجل لهذه الصفحة' };
      hash = `#${anchor}`;
    }
    const qs = params.toString();
    return { ok: true, value: `${pathname}${qs ? `?${qs}` : ''}${hash}` };
  }

  if (/^https:\/\//i.test(value)) {
    if (!allowExternal) return { ok: false, error: 'الروابط الخارجية غير مسموحة في هذا الحقل' };
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return { ok: false, error: 'رابط خارجي غير صالح' };
    }
    if (url.protocol !== 'https:') return { ok: false, error: 'يُسمح فقط بروابط https الآمنة' };
    if (url.username || url.password) return { ok: false, error: 'لا يُسمح ببيانات دخول داخل الرابط' };
    const host = url.hostname.toLowerCase();
    if (!host.includes('.') || host.endsWith('.local') || host === 'localhost' || /^[\d.]+$/.test(host) || host.includes(':')) {
      return { ok: false, error: 'نطاق الرابط الخارجي غير صالح' };
    }
    return { ok: true, value: url.toString() };
  }

  return { ok: false, error: 'يُسمح فقط بروابط داخلية مسجلة أو روابط https آمنة' };
}

export type ResolvedLink =
  | { kind: 'none' }
  | { kind: 'action'; action: CmsLinkAction }
  | { kind: 'internal'; href: string; pathname: string; search: string; hash: string }
  | { kind: 'external'; href: string };

/** Client-side resolution; re-validates so tampered payloads can never produce unsafe hrefs. */
export function resolveLink(target: string | undefined | null): ResolvedLink {
  const check = validateLinkTarget(target ?? '', { allowEmpty: true, allowExternal: true, allowActions: 'all' });
  if (!check.ok || !check.value) return { kind: 'none' };
  const value = check.value;
  if (value.startsWith('action:')) return { kind: 'action', action: value.slice(7) as CmsLinkAction };
  if (value.startsWith('/')) {
    const url = new URL(value, 'https://internal.invalid');
    return { kind: 'internal', href: value, pathname: url.pathname, search: url.search, hash: url.hash.slice(1) };
  }
  return { kind: 'external', href: value };
}

export function isSafeHttpsUrl(raw: string): boolean {
  const check = validateLinkTarget(raw, { allowEmpty: false, allowExternal: true, allowActions: [] });
  return check.ok && check.value.startsWith('https://');
}
