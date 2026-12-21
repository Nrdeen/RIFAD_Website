import type { ReactNode } from 'react';
import {
  APPROVED_BRAND_COLORS,
  HOME_SECTION_BUILTIN_COPY,
  HOME_SECTION_LABELS,
  HOME_SECTION_LAYOUTS,
  HOME_SECTION_LIMITS,
  HOME_SECTION_TEXT_SLOTS,
  INNER_BANNER_PAGE_LABELS,
  emptyTemplateContent,
  defaultCatalogItem,
} from '../../../lib/cms/defaults';
import { CMS_PUBLIC_PAGE_KEYS } from '../../../lib/cms/links';
import { PAGE_COPY_GROUPS } from '../../../lib/cms/page-copy';
import { PageCopyEditor } from './CmsPageCopyEditor';
import { announcementsByDevice } from '../../../lib/cms/runtime';
import {
  INNER_BANNER_PAGE_KEYS,
  PLAN_KEYS,
  SHOWCASE_SLOTS,
  SEO_PAGE_KEYS,
  type AnnouncementsDoc,
  type ShowcaseItem,
  type BrandingDoc,
  type CmsAnnouncement,
  type CmsDocKey,
  type CmsHeroSlide,
  type CmsHomeSection,
  type HomeTemplateKind,
} from '../../../lib/cms/types';
import { StatusBadge, useAdminT, type AdminLabel } from './adminCmsUi';
import { defaultShowcases } from '../../../lib/cms/showcases';
import { defaultHelpCenter } from '../../../lib/cms/help-center';
import {
  HELP_ONBOARDING_TOUR_IDS,
  HELP_PUBLISH_STATUSES,
  type HelpArticle,
  type HelpArticleSection,
  type HelpArticleStep,
  type HelpCategory,
  type HelpCenterDoc,
  type HelpFaqItem,
  type HelpOnboardingStep,
} from '../../../lib/cms/types';
import { CMS_PAGE_LABELS } from './CmsDocumentWorkspace';
import { FieldList, type FieldSpec, type FormEnv } from './CmsFormFields';
import { newLocalId } from './formPath';

export type CmsSubpageId =
  | 'overview'
  | 'announcements'
  | 'hero'
  | 'inner-banners'
  | 'home-sections'
  | 'navigation'
  | 'branding'
  | 'logos'
  | 'pages'
  | 'media'
  | 'catalog'
  | 'offerings'
  | 'showcases'
  | 'help-center'
  | 'footer'
  | 'contact'
  | 'translations'
  | 'seo'
  | 'responsive'
  | 'schedules'
  | 'history';

export interface CmsSubpageDef {
  id: CmsSubpageId;
  label: AdminLabel;
  description: AdminLabel;
  docKey?: CmsDocKey;
  previewPath?: string;
  fields?: FieldSpec[];
  legalNote?: boolean;
  aside?: (value: any) => ReactNode;
  /** Extra terms for the settings search (both languages). */
  keywords: string;
}

const bi = (ar: string, en: string): AdminLabel => ({ ar, en });

const PLACEHOLDER_HELP = bi(
  'يمكن استخدام {{commission_rate}} و{{promo_days}} و{{promo_sales}} و{{boost_week_price}} و{{phone}} و{{email}} لعرض القيم الفعلية تلقائياً.',
  'You can use {{commission_rate}}, {{promo_days}}, {{promo_sales}}, {{boost_week_price}}, {{phone}} and {{email}} to show live values.'
);

export const PUBLIC_PAGE_LABELS: Record<string, AdminLabel> = {
  ...CMS_PAGE_LABELS,
  detail: bi('صفحة الإعلان', 'Listing page'),
  add: bi('إضافة إعلان', 'Post listing'),
  seller: bi('صفحة البائع', 'Seller page'),
  dashboard: bi('لوحة الحساب', 'Account dashboard'),
  messages: bi('الرسائل', 'Messages'),
  login: bi('تسجيل الدخول', 'Sign in'),
};

const PAGE_OPTIONS = CMS_PUBLIC_PAGE_KEYS.map((key) => ({ value: key, label: PUBLIC_PAGE_LABELS[key] || bi(key, key) }));

const WINDOW_GROUP: FieldSpec = {
  kind: 'group',
  label: bi('فترة العرض (اختياري)', 'Display window (optional)'),
  help: bi('اتركها فارغة للعرض دائماً. تُطبق تلقائياً بتوقيت الرياض دون الحاجة لإعادة النشر.', 'Leave empty to always show. Applied automatically in Riyadh time without republishing.'),
  columns: 2,
  fields: [
    { kind: 'datetime', key: 'startAt', label: bi('يبدأ العرض في', 'Starts at') },
    { kind: 'datetime', key: 'endAt', label: bi('ينتهي العرض في', 'Ends at') },
  ],
};

function windowBadge(item: { startAt: string | null; endAt: string | null }): ReactNode {
  const now = Date.now();
  if (item.startAt && Date.parse(item.startAt) > now) return <StatusBadge tone="scheduled">مجدول / Scheduled</StatusBadge>;
  if (item.endAt && Date.parse(item.endAt) <= now) return <StatusBadge tone="archived">انتهى / Ended</StatusBadge>;
  return null;
}

/* ------------------------------------------------------------ §5 Announcements */

const ANNOUNCEMENT_ICONS = [
  { value: '', label: bi('بدون أيقونة', 'No icon') },
  { value: 'megaphone', label: bi('مكبر صوت', 'Megaphone') },
  { value: 'tag', label: bi('بطاقة سعر', 'Tag') },
  { value: 'gift', label: bi('هدية', 'Gift') },
  { value: 'star', label: bi('نجمة', 'Star') },
  { value: 'info', label: bi('معلومة', 'Info') },
  { value: 'bell', label: bi('جرس', 'Bell') },
  { value: 'truck', label: bi('شاحنة', 'Truck') },
  { value: 'percent', label: bi('نسبة مئوية', 'Percent') },
];

function newAnnouncement(): CmsAnnouncement {
  return {
    id: newLocalId('ann'),
    status: 'active',
    enabled: true,
    priority: 10,
    internalName: '',
    headline: { ar: '', en: '' },
    description: { ar: '', en: '' },
    ctaLabel: { ar: '', en: '' },
    ctaTarget: '',
    icon: 'megaphone',
    iconImage: '',
    tone: 'dark-gold',
    backgroundColor: '#3D2E20',
    textColor: '#FFFFFF',
    dismissible: true,
    devices: { mobile: true, tablet: true, desktop: true },
    pages: 'all',
    startAt: null,
    endAt: null,
  };
}

function AnnouncementsAside({ value }: { value: AnnouncementsDoc }) {
  const { t, isEn } = useAdminT();
  const now = Date.now();
  const rows = announcementsByDevice(value, 'home', now);
  const deviceLabel = { mobile: t('الجوال', 'Mobile'), tablet: t('اللوحي', 'Tablet'), desktop: t('سطح المكتب', 'Desktop') };
  return (
    <div className="rounded-xl border border-[#E3E8E4] bg-white p-4 text-[12.5px] dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
      <p className="font-bold text-[#192B26] dark:text-[var(--color-ink)]">{t('ما يظهر الآن في الرئيسية (حسب المسودة)', 'Showing now on Home (per draft)')}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-[#64716B]">{t('لا يوجد إعلان فعّال حالياً.', 'No active announcement right now.')}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((row) => (
            <li key={row.announcement.id} className="rounded-md border border-[#E3E8E4] p-2">
              <p className="font-semibold">{isEn ? row.announcement.headline.en || row.announcement.headline.ar : row.announcement.headline.ar}</p>
              <p className="text-[11.5px] text-[#64716B]">{row.devices.map((d) => deviceLabel[d]).join(' · ')}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ANNOUNCEMENT_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'يظهر أعلى الموقع إعلان واحد لكل نوع جهاز: الأعلى أولوية بين الإعلانات المفعّلة ضمن فترة عرضها والصفحة الحالية. المؤرشفة لا تظهر وتبقى محفوظة.',
      'One announcement per device type shows at the top: the highest priority among enabled announcements within their window and page scope. Archived ones are hidden but kept.'
    ),
  },
  {
    kind: 'list',
    key: 'items',
    label: bi('الإعلانات الترويجية', 'Promotional announcements'),
    idPrefix: 'ann',
    archivable: true,
    duplicable: true,
    max: 20,
    newItem: newAnnouncement,
    addLabel: bi('إضافة إعلان', 'Add announcement'),
    itemTitle: (a: CmsAnnouncement, i, env: FormEnv) =>
      a.internalName || (env.isEn ? a.headline.en || a.headline.ar : a.headline.ar || a.headline.en) || `#${i + 1}`,
    itemBadges: (a: CmsAnnouncement) => (
      <>
        {a.enabled ? <StatusBadge tone="published">مفعّل / On</StatusBadge> : <StatusBadge tone="default">متوقف / Off</StatusBadge>}
        {windowBadge(a)}
      </>
    ),
    item: [
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'text', key: 'internalName', label: bi('اسم داخلي', 'Internal name'), max: 80, help: bi('لا يظهر للزوار.', 'Not shown to visitors.') },
          { kind: 'number', key: 'priority', label: bi('الأولوية', 'Priority'), min: 0, max: 1000, help: bi('الرقم الأعلى يظهر أولاً.', 'Higher shows first.') },
        ],
      },
      { kind: 'toggle', key: 'enabled', label: bi('مفعّل', 'Enabled') },
      { kind: 'bi', key: 'headline', label: bi('نص الإعلان', 'Headline'), max: 160, required: true, help: PLACEHOLDER_HELP },
      {
        kind: 'bi',
        key: 'description',
        label: bi('تفاصيل العرض', 'Offer details'),
        max: 400,
        multiline: true,
        help: bi('تظهر في نافذة تفاصيل العرض عند اختيار وجهة الزر "نافذة تفاصيل العرض الترويجي".', 'Shown in the offer details dialog when the button opens the promotional offer dialog.'),
      },
      { kind: 'bi', key: 'ctaLabel', label: bi('نص الزر', 'Button label'), max: 50 },
      { kind: 'link', key: 'ctaTarget', label: bi('وجهة الزر', 'Button destination'), policy: 'any' },
      {
        kind: 'group',
        label: bi('المظهر', 'Appearance'),
        columns: 2,
        fields: [
          { kind: 'select', key: 'icon', label: bi('الأيقونة', 'Icon'), options: ANNOUNCEMENT_ICONS },
          {
            kind: 'select',
            key: 'tone',
            label: bi('نمط الألوان', 'Color style'),
            options: [
              { value: 'dark-gold', label: bi('داكن ذهبي (المعتمد)', 'Dark gold (approved)') },
              { value: 'primary', label: bi('بني أساسي', 'Primary brown') },
              { value: 'warm-cream', label: bi('كريمي دافئ', 'Warm cream') },
              { value: 'custom', label: bi('ألوان مخصصة', 'Custom colors') },
            ],
          },
          {
            kind: 'image',
            key: 'iconImage',
            label: bi('أيقونة مخصصة (اختياري)', 'Custom icon (optional)'),
            folder: 'icons',
            recommend: { width: 64, height: 64 },
            builtinGroups: ['icon'],
            emptyLabel: bi('بدون — تُستخدم الأيقونة المختارة', 'None — uses the selected icon'),
          },
          { kind: 'toggle', key: 'dismissible', label: bi('يمكن للزائر إغلاقه', 'Visitors can dismiss') },
        ],
      },
      {
        kind: 'when',
        test: (a: CmsAnnouncement) => a.tone === 'custom',
        fields: [
          {
            kind: 'group',
            columns: 2,
            fields: [
              { kind: 'color', key: 'backgroundColor', label: bi('لون الخلفية', 'Background') },
              {
                kind: 'color',
                key: 'textColor',
                label: bi('لون النص', 'Text color'),
                contrastAgainst: (a: CmsAnnouncement) => a.backgroundColor,
                minContrast: 4.5,
                help: bi('يجب أن يحقق تبايناً 4.5:1 على الأقل مع الخلفية.', 'Must reach at least 4.5:1 contrast with the background.'),
              },
            ],
          },
        ],
      },
      { kind: 'devices', key: 'devices', label: bi('الأجهزة', 'Devices') },
      { kind: 'pageScope', key: 'pages', label: bi('الصفحات', 'Pages'), options: PAGE_OPTIONS, allowAll: true },
      WINDOW_GROUP,
    ],
  },
];

/* ------------------------------------------------------------ §6 Hero */

function newSlide(): CmsHeroSlide {
  const center = { x: 50, y: 50 };
  return {
    id: newLocalId('slide'),
    status: 'active',
    visible: true,
    internalName: '',
    eyebrow: { ar: '', en: '' },
    title: { ar: '', en: '' },
    description: { ar: '', en: '' },
    images: { desktop: 'asset:hero-1', tablet: '', mobile: '', desktopDark: '', tabletDark: '', mobileDark: '' },
    balancedFrame: false,
    focal: { desktop: { ...center }, tablet: { ...center }, mobile: { ...center } },
    overlayColor: '#000000',
    overlayOpacity: 0,
    textAlign: 'start',
    textColor: '',
    showSearch: true,
    primaryCta: { label: { ar: '', en: '' }, target: '' },
    secondaryCta: { label: { ar: '', en: '' }, target: '' },
    alt: { ar: '', en: '' },
    startAt: null,
    endAt: null,
  };
}

const CTA_FIELDS: FieldSpec[] = [
  { kind: 'bi', key: 'label', label: bi('نص الزر', 'Label'), max: 40 },
  { kind: 'link', key: 'target', label: bi('الوجهة', 'Destination'), policy: 'any' },
];

const HERO_FIELDS: FieldSpec[] = [
  {
    kind: 'group',
    key: 'carousel',
    label: bi('إعدادات العرض المتحرك', 'Carousel settings'),
    collapsible: true,
    columns: 2,
    fields: [
      { kind: 'toggle', key: 'autoplay', label: bi('تشغيل تلقائي', 'Autoplay') },
      { kind: 'toggle', key: 'pauseOnHover', label: bi('إيقاف مؤقت عند مرور المؤشر', 'Pause on hover') },
      { kind: 'number', key: 'intervalMs', label: bi('مدة عرض الشريحة', 'Slide duration'), min: 3000, max: 20000, step: 100, unit: bi('ملي ثانية', 'ms') },
      { kind: 'number', key: 'transitionMs', label: bi('مدة الانتقال', 'Transition'), min: 0, max: 2000, step: 50, unit: bi('ملي ثانية', 'ms') },
      {
        kind: 'select',
        key: 'animation',
        label: bi('نوع الحركة', 'Animation'),
        options: [
          { value: 'crossfade', label: bi('تلاشي متداخل (المعتمد)', 'Crossfade (approved)') },
          { value: 'gentle-zoom', label: bi('تكبير هادئ', 'Gentle zoom') },
          { value: 'none', label: bi('بدون حركة', 'None') },
        ],
        help: bi('تُحترم إعدادات تقليل الحركة لدى الزائر دائماً.', "Visitors' reduced-motion preference is always respected."),
      },
      { kind: 'toggle', key: 'arrows', label: bi('أسهم التنقل', 'Arrows') },
      { kind: 'toggle', key: 'dots', label: bi('نقاط التنقل', 'Dots') },
      { kind: 'toggle', key: 'swipe', label: bi('السحب باللمس', 'Touch swipe') },
    ],
  },
  {
    kind: 'list',
    key: 'slides',
    label: bi('شرائح البانر الرئيسي', 'Hero slides'),
    idPrefix: 'slide',
    archivable: true,
    duplicable: true,
    max: 8,
    min: 1,
    newItem: newSlide,
    addLabel: bi('إضافة شريحة', 'Add slide'),
    itemTitle: (s: CmsHeroSlide, i, env: FormEnv) =>
      s.internalName || (env.isEn ? s.title.en || s.title.ar : s.title.ar || s.title.en) || `#${i + 1}`,
    itemBadges: (s: CmsHeroSlide) => (
      <>
        {!s.visible && <StatusBadge tone="default">مخفية / Hidden</StatusBadge>}
        {windowBadge(s)}
      </>
    ),
    item: [
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'text', key: 'internalName', label: bi('اسم داخلي', 'Internal name'), max: 80 },
          { kind: 'toggle', key: 'visible', label: bi('ظاهرة', 'Visible') },
        ],
      },
      { kind: 'bi', key: 'eyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 120 },
      { kind: 'bi', key: 'title', label: bi('العنوان الرئيسي', 'Headline'), max: 120, required: true, help: PLACEHOLDER_HELP },
      { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 320, multiline: true },
      {
        kind: 'imageSet',
        key: 'images',
        label: bi('صور الشريحة', 'Slide images'),
        folder: 'banners',
        builtinGroups: ['hero'],
        recommend: {
          desktop: { width: 1774, height: 887, note: bi('نسبة 2:1', '2:1 ratio') },
          tablet: { width: 1536, height: 1024 },
          mobile: { width: 1080, height: 1350, note: bi('صورة طولية للجوال', 'Portrait for phones') },
        },
      },
      { kind: 'focalSet', key: 'focal', imagesKey: 'images', label: bi('نقطة التركيز لكل جهاز', 'Focal point per device') },
      {
        kind: 'toggle',
        key: 'balancedFrame',
        label: bi('إطار متوازن للصور العريضة', 'Balanced frame for wide images'),
        help: bi('يحافظ على ظهور العناصر الطويلة كاملة على الشاشات العريضة (كما في التصميم المعتمد).', 'Keeps tall subjects fully framed on wide screens (approved behavior).'),
      },
      {
        kind: 'group',
        label: bi('الطبقة والنص', 'Overlay & text'),
        columns: 2,
        fields: [
          { kind: 'color', key: 'overlayColor', label: bi('لون طبقة التعتيم', 'Overlay color') },
          { kind: 'number', key: 'overlayOpacity', label: bi('شفافية الطبقة', 'Overlay opacity'), min: 0, max: 70, unit: bi('٪', '%') },
          {
            kind: 'color',
            key: 'textColor',
            label: bi('لون النص (اختياري)', 'Text color (optional)'),
            allowEmpty: true,
            contrastAgainst: (s: CmsHeroSlide) => (s.overlayOpacity >= 30 ? s.overlayColor : null),
          },
          {
            kind: 'select',
            key: 'textAlign',
            label: bi('محاذاة النص', 'Text alignment'),
            options: [
              { value: 'start', label: bi('بداية السطر (المعتمد)', 'Start (approved)') },
              { value: 'center', label: bi('وسط', 'Center') },
              { value: 'end', label: bi('نهاية السطر', 'End') },
            ],
          },
        ],
      },
      { kind: 'toggle', key: 'showSearch', label: bi('إظهار مربع البحث', 'Show search box') },
      { kind: 'group', key: 'primaryCta', label: bi('الزر الأساسي (اختياري)', 'Primary button (optional)'), columns: 2, fields: CTA_FIELDS },
      { kind: 'group', key: 'secondaryCta', label: bi('الزر الثانوي (اختياري)', 'Secondary button (optional)'), columns: 2, fields: CTA_FIELDS },
      {
        kind: 'bi',
        key: 'alt',
        label: bi('النص البديل للصورة', 'Image alt text'),
        max: 200,
        help: bi('يصف الصورة لقارئات الشاشة ومحركات البحث.', 'Describes the image for screen readers and search engines.'),
      },
      WINDOW_GROUP,
    ],
  },
];

/* ------------------------------------------------------------ §7 Inner banners */

const HEIGHT_OPTIONS = [
  { value: 'compact', label: bi('مدمج', 'Compact') },
  { value: 'standard', label: bi('قياسي (المعتمد)', 'Standard (approved)') },
  { value: 'tall', label: bi('مرتفع', 'Tall') },
];

const INNER_IMAGE_RECOMMEND = {
  desktop: { width: 2172, height: 724, note: bi('نسبة 3:1 — الخلفية المعتمدة كريمية فاتحة', '3:1 ratio — approved artwork is warm cream') },
  tablet: { width: 1536, height: 640 },
  mobile: { width: 1080, height: 720 },
};

const INNER_BANNER_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'الخلفية الفاتحة المعتمدة (كريمي دافئ) والداكنة محفوظتان كافتراضي. أي تغيير هنا يُطبّق على كل الصفحات الداخلية التي لا تملك صورة مخصصة.',
      'The approved light (warm cream) and dark artworks stay as defaults. Changes here apply to every inner page without its own image.'
    ),
  },
  {
    kind: 'group',
    key: 'shared',
    label: bi('الخلفية والتنسيق المشترك', 'Shared background & layout'),
    fields: [
      { kind: 'imageSet', key: 'images', label: bi('صور الخلفية المشتركة', 'Shared background images'), folder: 'banners', builtinGroups: ['banner'], recommend: INNER_IMAGE_RECOMMEND },
      { kind: 'focal', key: 'focal', label: bi('نقطة التركيز', 'Focal point'), imageFrom: (shared: any) => shared?.images?.desktop || '' },
      {
        kind: 'group',
        key: 'height',
        label: bi('ارتفاع البانر', 'Banner height'),
        columns: 2,
        fields: [
          { kind: 'select', key: 'desktop', label: bi('سطح المكتب', 'Desktop'), options: HEIGHT_OPTIONS },
          { kind: 'select', key: 'tablet', label: bi('الجهاز اللوحي', 'Tablet'), options: HEIGHT_OPTIONS },
          { kind: 'select', key: 'mobile', label: bi('الجوال', 'Mobile'), options: HEIGHT_OPTIONS },
        ],
      },
      {
        kind: 'group',
        columns: 2,
        fields: [
          {
            kind: 'select',
            key: 'textAlign',
            label: bi('محاذاة النص', 'Text alignment'),
            options: [
              { value: 'start', label: bi('بداية السطر (المعتمد)', 'Start (approved)') },
              { value: 'center', label: bi('وسط', 'Center') },
            ],
          },
          {
            kind: 'select',
            key: 'titleStyle',
            label: bi('نمط العنوان', 'Title style'),
            options: [
              { value: 'display', label: bi('عرضي (المعتمد)', 'Display (approved)') },
              { value: 'classic', label: bi('كلاسيكي', 'Classic') },
            ],
          },
          {
            kind: 'select',
            key: 'subtitleStyle',
            label: bi('نمط الوصف', 'Subtitle style'),
            options: [
              { value: 'muted', label: bi('هادئ (المعتمد)', 'Muted (approved)') },
              { value: 'ink', label: bi('داكن', 'Ink') },
            ],
          },
          { kind: 'color', key: 'overlayColor', label: bi('لون طبقة التعتيم', 'Overlay color') },
          { kind: 'number', key: 'overlayOpacity', label: bi('شفافية الطبقة', 'Overlay opacity'), min: 0, max: 60, unit: bi('٪', '%') },
        ],
      },
      { kind: 'toggle', key: 'showTitleRule', label: bi('الخط الذهبي تحت العنوان', 'Gold rule under title') },
      { kind: 'toggle', key: 'showDarkCurve', label: bi('منحنى الزخرفة في الوضع الداكن', 'Decorative curve in dark mode') },
      { kind: 'toggle', key: 'mirrorInEnglish', label: bi('عكس اتجاه الصورة في الإنجليزية', 'Mirror artwork in English') },
    ],
  },
  {
    kind: 'record',
    key: 'pages',
    label: bi('إعدادات كل صفحة', 'Per-page settings'),
    help: bi('افتح الصفحة لتخصيص نصها أو صورتها؛ الصفحات غير المعدلة ترث النص الحالي والخلفية المشتركة.', 'Open a page to customize its text or image; untouched pages inherit their current text and the shared background.'),
    entries: (env) =>
      INNER_BANNER_PAGE_KEYS.map((key) => ({
        key,
        label: env.isEn ? INNER_BANNER_PAGE_LABELS[key].en : INNER_BANNER_PAGE_LABELS[key].ar,
      })),
    entryBadges: (page: any) => (
      <>
        {page?.textMode === 'custom' && <StatusBadge tone="draft">نص مخصص / Custom text</StatusBadge>}
        {page?.imageMode === 'custom' && <StatusBadge tone="draft">صورة مخصصة / Custom image</StatusBadge>}
      </>
    ),
    item: [
      {
        kind: 'select',
        key: 'textMode',
        label: bi('نص البانر', 'Banner text'),
        options: [
          { value: 'inherit', label: bi('النص الحالي للصفحة', "Page's current text") },
          { value: 'custom', label: bi('نص مخصص', 'Custom text') },
        ],
      },
      {
        kind: 'when',
        test: (page: any) => page?.textMode === 'custom',
        fields: [
          { kind: 'bi', key: 'eyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 140 },
          { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 140, required: true, help: PLACEHOLDER_HELP },
          { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 360, multiline: true },
        ],
      },
      {
        kind: 'select',
        key: 'imageMode',
        label: bi('صورة الخلفية', 'Background image'),
        options: [
          { value: 'shared', label: bi('الخلفية المشتركة', 'Shared background') },
          { value: 'custom', label: bi('صورة خاصة بهذه الصفحة', 'Page-specific image') },
        ],
      },
      {
        kind: 'when',
        test: (page: any) => page?.imageMode === 'custom',
        fields: [
          { kind: 'imageSet', key: 'images', label: bi('صور البانر', 'Banner images'), folder: 'banners', builtinGroups: ['banner'], recommend: INNER_IMAGE_RECOMMEND },
          { kind: 'focal', key: 'focal', label: bi('نقطة التركيز', 'Focal point'), imageFrom: (page: any) => page?.images?.desktop || '' },
        ],
      },
      {
        kind: 'group',
        columns: 2,
        fields: [
          {
            kind: 'select',
            key: 'heightOverride',
            label: bi('الارتفاع', 'Height'),
            options: [{ value: '', label: bi('حسب الإعداد المشترك', 'Use shared setting') }, ...HEIGHT_OPTIONS],
          },
          {
            kind: 'select',
            key: 'textAlignOverride',
            label: bi('المحاذاة', 'Alignment'),
            options: [
              { value: '', label: bi('حسب الإعداد المشترك', 'Use shared setting') },
              { value: 'start', label: bi('بداية السطر', 'Start') },
              { value: 'center', label: bi('وسط', 'Center') },
            ],
          },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------ §8 Home sections */

const TEMPLATE_LABELS: Record<HomeTemplateKind, AdminLabel> = {
  'promo-banner': bi('بانر ترويجي بصورة', 'Promo banner'),
  'info-cards': bi('بطاقات معلومات', 'Info cards'),
  'cta-band': bi('شريط دعوة لإجراء', 'Call-to-action band'),
};

function newTemplateSection(template: HomeTemplateKind): CmsHomeSection {
  return {
    id: newLocalId('tpl'),
    kind: 'template',
    builtin: '',
    template,
    internalName: '',
    visible: true,
    devices: { mobile: true, tablet: true, desktop: true },
    eyebrow: { ar: '', en: '' },
    title: { ar: '', en: '' },
    subtitle: { ar: '', en: '' },
    texts: {},
    limit: 0,
    layout: 'default',
    featuredCategoryIds: [],
    featuredBreedIds: [],
    featuredListingIds: [],
    featuredBreederIds: [],
    content: emptyTemplateContent(),
    startAt: null,
    endAt: null,
  };
}

const builtinCopy = (field: 'eyebrow' | 'title' | 'subtitle') => (section: CmsHomeSection) =>
  section.kind === 'builtin' && section.builtin ? HOME_SECTION_BUILTIN_COPY[section.builtin]?.[field] : undefined;

/** Copy fields each built-in section actually renders (custom templates render all three). */
const SECTION_COPY_FIELDS: Record<string, Array<'eyebrow' | 'title' | 'subtitle'>> = {
  categories: ['eyebrow', 'title', 'subtitle'],
  latestListings: ['eyebrow', 'title', 'subtitle'],
  activityTicker: ['eyebrow', 'title'],
  howItWorks: ['eyebrow', 'title'],
  priceIndex: ['eyebrow', 'title', 'subtitle'],
  boostSpotlight: ['eyebrow', 'title', 'subtitle'],
  dualAction: ['eyebrow', 'title'],
  packages: ['eyebrow', 'title', 'subtitle'],
  faq: ['eyebrow', 'title', 'subtitle'],
  newsletter: ['title', 'subtitle'],
  featuredBreeds: ['title', 'subtitle'],
  featuredBreeders: ['title', 'subtitle'],
  servicesTools: ['title', 'subtitle'],
};

const sectionShows = (field: 'eyebrow' | 'title' | 'subtitle') => (section: CmsHomeSection) =>
  section.kind === 'template' || (SECTION_COPY_FIELDS[section.builtin] || []).includes(field);

const HOME_SECTION_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'رتّب أقسام الرئيسية بالسحب أو بالأسهم، وأخفِ أي قسم دون حذفه. الحقول النصية الفارغة تعرض النص المعتمد الحالي. الأقسام الأساسية لا تُحذف.',
      'Reorder home sections by dragging or with the arrows, and hide any section without deleting it. Empty text fields show the approved copy. Built-in sections cannot be deleted.'
    ),
  },
  {
    kind: 'list',
    key: 'sections',
    label: bi('أقسام الصفحة الرئيسية', 'Home page sections'),
    idPrefix: 'tpl',
    max: 21,
    removable: (s: CmsHomeSection) => s.kind === 'template',
    addOptions: (Object.keys(TEMPLATE_LABELS) as HomeTemplateKind[]).map((tpl) => ({
      label: bi(`إضافة: ${TEMPLATE_LABELS[tpl].ar}`, `Add: ${TEMPLATE_LABELS[tpl].en}`),
      create: () => newTemplateSection(tpl),
    })),
    itemTitle: (s: CmsHomeSection, i, env: FormEnv) => {
      if (s.kind === 'builtin' && s.builtin) {
        const label = HOME_SECTION_LABELS[s.builtin];
        return env.isEn ? label.en : label.ar;
      }
      return s.internalName || (env.isEn ? s.title.en || s.title.ar : s.title.ar || s.title.en) || `#${i + 1}`;
    },
    itemBadges: (s: CmsHomeSection) => (
      <>
        {s.visible ? <StatusBadge tone="published">ظاهر / Visible</StatusBadge> : <StatusBadge tone="default">مخفي / Hidden</StatusBadge>}
        {s.kind === 'template' && <StatusBadge tone="legacy">{TEMPLATE_LABELS[s.template as HomeTemplateKind]?.ar || 'مخصص'}</StatusBadge>}
        {windowBadge(s)}
      </>
    ),
    item: [
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'text', key: 'internalName', label: bi('اسم داخلي', 'Internal name'), max: 80 },
          { kind: 'toggle', key: 'visible', label: bi('ظاهر في الرئيسية', 'Visible on home') },
        ],
      },
      { kind: 'devices', key: 'devices', label: bi('الأجهزة', 'Devices') },
      {
        kind: 'when',
        test: sectionShows('eyebrow'),
        fields: [{ kind: 'bi', key: 'eyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 120, builtin: builtinCopy('eyebrow') }],
      },
      { kind: 'bi', key: 'title', label: bi('عنوان القسم', 'Section title'), max: 160, builtin: builtinCopy('title'), help: PLACEHOLDER_HELP },
      {
        kind: 'when',
        test: sectionShows('subtitle'),
        fields: [{ kind: 'bi', key: 'subtitle', label: bi('الوصف', 'Subtitle'), max: 320, multiline: true, builtin: builtinCopy('subtitle') }],
      },
      {
        kind: 'custom',
        render: ({ parent, onChange, path, env }) => {
          const section = parent as CmsHomeSection;
          const slots = section.kind === 'builtin' && section.builtin ? HOME_SECTION_TEXT_SLOTS[section.builtin] || [] : [];
          if (!slots.length) return null;
          return (
            <FieldList
              fields={slots.map((slot) => ({
                kind: 'bi' as const,
                key: slot.key,
                label: slot.label,
                max: 240,
                builtin: () => slot.builtin,
              }))}
              parent={section.texts || {}}
              onChange={(texts) => onChange({ ...section, texts })}
              path={[...path, 'texts']}
              env={env}
            />
          );
        },
      },
      {
        kind: 'custom',
        render: ({ parent, onChange, path, env }) => {
          const section = parent as CmsHomeSection;
          if (section.kind !== 'builtin' || !section.builtin) return null;
          const limits = HOME_SECTION_LIMITS[section.builtin];
          const layouts = HOME_SECTION_LAYOUTS[section.builtin];
          const fields: FieldSpec[] = [];
          if (limits) {
            fields.push({ kind: 'number', key: 'limit', label: bi('عدد العناصر المعروضة', 'Items shown'), min: limits.min, max: limits.max });
          }
          if (layouts && layouts.length > 1) {
            fields.push({ kind: 'select', key: 'layout', label: bi('التخطيط', 'Layout'), options: layouts.map((l) => ({ value: l.id, label: l.label })) });
          }
          if (section.builtin === 'categories') {
            fields.push({
              kind: 'multiSelect',
              key: 'featuredCategoryIds',
              label: bi('الفئات المعروضة وترتيبها', 'Categories shown & order'),
              options: (e) => e.options.categories.filter((c) => c.value.startsWith('cat_')),
              max: 8,
            });
          }
          if (section.builtin === 'featuredBreeds') {
            fields.push({ kind: 'multiSelect', key: 'featuredBreedIds', label: bi('السلالات المختارة', 'Selected breeds'), options: (e) => e.options.breeds, max: 10 });
          }
          if (section.builtin === 'latestListings') {
            fields.push({
              kind: 'multiSelect',
              key: 'featuredListingIds',
              label: bi('إعلانات مثبتة في البداية', 'Pinned listings first'),
              help: bi('تظهر الإعلانات المثبتة المنشورة أولاً ثم بقية أحدث الإعلانات.', 'Published pinned listings show first, followed by the latest listings.'),
              options: (e) => e.options.listings,
              max: 12,
            });
          }
          if (section.builtin === 'featuredBreeders') {
            fields.push({ kind: 'multiSelect', key: 'featuredBreederIds', label: bi('المربون المختارون', 'Selected breeders'), options: (e) => e.options.breeders, max: 12 });
          }
          if (!fields.length) return null;
          return <FieldList fields={fields} parent={section} onChange={onChange} path={path} env={env} />;
        },
      },
      {
        kind: 'when',
        test: (s: CmsHomeSection) => s.kind === 'template',
        fields: [
          {
            kind: 'group',
            key: 'content',
            label: bi('محتوى القسم المخصص', 'Custom section content'),
            fields: [
              {
                kind: 'select',
                key: 'tone',
                label: bi('نمط الخلفية', 'Background style'),
                options: [
                  { value: 'cream', label: bi('كريمي', 'Cream') },
                  { value: 'dark', label: bi('داكن', 'Dark') },
                  { value: 'gold', label: bi('ذهبي', 'Gold') },
                ],
              },
              { kind: 'image', key: 'image', label: bi('صورة (اختياري)', 'Image (optional)'), folder: 'pages', recommend: { width: 1600, height: 700 } },
              { kind: 'bi', key: 'body', label: bi('النص', 'Body'), max: 600, multiline: true },
              { kind: 'group', key: 'cta', label: bi('زر الإجراء (اختياري)', 'Action button (optional)'), columns: 2, fields: CTA_FIELDS },
              {
                kind: 'list',
                key: 'cards',
                label: bi('البطاقات (لقالب بطاقات المعلومات)', 'Cards (info-cards template)'),
                idPrefix: 'card',
                max: 4,
                newItem: () => ({ id: newLocalId('card'), icon: 'star', title: { ar: '', en: '' }, text: { ar: '', en: '' } }),
                addLabel: bi('إضافة بطاقة', 'Add card'),
                itemTitle: (c: any, i, env: FormEnv) => (env.isEn ? c.title?.en || c.title?.ar : c.title?.ar || c.title?.en) || `#${i + 1}`,
                item: [
                  {
                    kind: 'select',
                    key: 'icon',
                    label: bi('الأيقونة', 'Icon'),
                    options: [
                      { value: 'shield', label: bi('درع', 'Shield') },
                      { value: 'truck', label: bi('شاحنة', 'Truck') },
                      { value: 'star', label: bi('نجمة', 'Star') },
                      { value: 'chat', label: bi('محادثة', 'Chat') },
                      { value: 'scale', label: bi('ميزان', 'Scale') },
                      { value: 'calendar', label: bi('تقويم', 'Calendar') },
                      { value: 'badge', label: bi('شارة', 'Badge') },
                      { value: 'map', label: bi('خريطة', 'Map') },
                    ],
                  },
                  { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 80 },
                  { kind: 'bi', key: 'text', label: bi('النص', 'Text'), max: 240, multiline: true },
                ],
              },
            ],
          },
        ],
      },
      WINDOW_GROUP,
    ],
  },
];

/* ------------------------------------------------------------ §10 Navigation */

const MEGA_LABELS: Record<string, AdminLabel> = {
  listings: bi('قائمة الإعلانات', 'Listings menu'),
  breeders: bi('قائمة المربين', 'Breeders menu'),
  services: bi('قائمة الأدوات', 'Tools menu'),
  about: bi('قائمة من نحن', 'About menu'),
};

const NAV_FIELDS: FieldSpec[] = [
  {
    kind: 'list',
    key: 'header',
    label: bi('روابط القائمة العلوية', 'Header links'),
    fixed: true,
    help: bi('رتّب الروابط أو أخفها وعدّل نصوصها. رابط الرئيسية أساسي ولا يُخفى.', 'Reorder, hide or rename links. Home is essential and cannot be hidden.'),
    itemTitle: (item: any, i, env: FormEnv) => (env.isEn ? item.label?.en : item.label?.ar) || item.key,
    itemBadges: (item: any) => (!item.visible ? <StatusBadge tone="default">مخفي / Hidden</StatusBadge> : null),
    item: [
      { kind: 'bi', key: 'label', label: bi('النص', 'Label'), max: 30, required: true },
      {
        kind: 'toggle',
        key: 'visible',
        label: bi('ظاهر', 'Visible'),
        lockedWhen: (item: any) => item.key === 'home',
        lockedReason: bi('رابط الرئيسية عنصر أساسي.', 'Home is an essential link.'),
      },
    ],
  },
  {
    kind: 'record',
    key: 'megaMenus',
    label: bi('القوائم المنسدلة الكبيرة', 'Mega menus'),
    entries: (env) =>
      Object.keys(MEGA_LABELS).map((key) => ({ key, label: env.isEn ? MEGA_LABELS[key].en : MEGA_LABELS[key].ar })),
    item: (menuKey) => [
      ...(menuKey === 'listings'
        ? ([
            {
              kind: 'toggle',
              key: 'showCategoryTabs',
              label: bi('إظهار مجموعات الفئات الرئيسية تلقائياً', 'Show main category groups automatically'),
              help: bi('تُبنى من الفئات المعتمدة (الأغنام، الماعز، الإبل…) مع أسمائها وصورها من صفحة الفئات.', 'Built from the approved categories with names/images from the catalog page.'),
            },
          ] as FieldSpec[])
        : []),
      {
        kind: 'group',
        key: 'feature',
        label: bi('البطاقة المميزة في القائمة', 'Featured card'),
        collapsible: true,
        fields: [
          { kind: 'toggle', key: 'visible', label: bi('ظاهرة', 'Visible') },
          { kind: 'bi', key: 'eyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 60 },
          { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 80 },
          { kind: 'bi', key: 'text', label: bi('النص', 'Text'), max: 160 },
          { kind: 'bi', key: 'cta', label: bi('نص الزر', 'Button label'), max: 40 },
          { kind: 'link', key: 'target', label: bi('الوجهة', 'Destination'), policy: 'internal' },
          { kind: 'image', key: 'image', label: bi('الصورة', 'Image'), folder: 'banners', builtinGroups: ['menu'], recommend: { width: 800, height: 600 } },
          { kind: 'text', key: 'imagePosition', label: bi('موضع الصورة', 'Image position'), dir: 'ltr', max: 9, placeholder: '50% 50%', help: bi('مثل 50% 50% (أفقي ثم رأسي).', 'e.g. 50% 50% (horizontal then vertical).') },
        ],
      },
      {
        kind: 'list',
        key: 'tabs',
        label: bi('المجموعات', 'Groups'),
        idPrefix: 'tab',
        max: 6,
        duplicable: true,
        newItem: () => ({ id: newLocalId('tab'), name: { ar: '', en: '' }, caption: { ar: '', en: '' }, visible: true, image: '', imagePosition: '', target: '', items: [] }),
        addLabel: bi('إضافة مجموعة', 'Add group'),
        itemTitle: (tab: any, i, env: FormEnv) => (env.isEn ? tab.name?.en || tab.name?.ar : tab.name?.ar || tab.name?.en) || `#${i + 1}`,
        itemBadges: (tab: any) => (!tab.visible ? <StatusBadge tone="default">مخفية / Hidden</StatusBadge> : null),
        item: [
          { kind: 'toggle', key: 'visible', label: bi('ظاهرة', 'Visible') },
          { kind: 'bi', key: 'name', label: bi('اسم المجموعة', 'Group name'), max: 60, required: true },
          { kind: 'bi', key: 'caption', label: bi('وصف قصير', 'Caption'), max: 160 },
          { kind: 'link', key: 'target', label: bi('وجهة المجموعة', 'Group destination'), policy: 'internal' },
          { kind: 'image', key: 'image', label: bi('صورة المجموعة', 'Group image'), folder: 'banners', builtinGroups: ['menu'], recommend: { width: 800, height: 600 } },
          { kind: 'text', key: 'imagePosition', label: bi('موضع الصورة', 'Image position'), dir: 'ltr', max: 9, placeholder: '50% 50%' },
          {
            kind: 'list',
            key: 'items',
            label: bi('الروابط', 'Links'),
            idPrefix: 'item',
            max: 8,
            newItem: () => ({ id: newLocalId('item'), label: { ar: '', en: '' }, target: '/', visible: true }),
            addLabel: bi('إضافة رابط', 'Add link'),
            itemTitle: (item: any, i, env: FormEnv) => (env.isEn ? item.label?.en || item.label?.ar : item.label?.ar || item.label?.en) || `#${i + 1}`,
            itemBadges: (item: any) => (!item.visible ? <StatusBadge tone="default">مخفي / Hidden</StatusBadge> : null),
            item: [
              { kind: 'toggle', key: 'visible', label: bi('ظاهر', 'Visible') },
              { kind: 'bi', key: 'label', label: bi('نص الرابط', 'Link text'), max: 70, required: true },
              { kind: 'link', key: 'target', label: bi('الوجهة', 'Destination'), policy: 'internal', allowEmpty: false },
            ],
          },
        ],
      },
    ],
  },
  {
    kind: 'list',
    key: 'bottomNav',
    label: bi('شريط التنقل السفلي للجوال', 'Mobile bottom navigation'),
    fixed: true,
    help: bi('الرئيسية والحساب عنصران أساسيان. يجب أن تبقى 3 عناصر على الأقل ظاهرة.', 'Home and Account are essential. At least 3 items must stay visible.'),
    itemTitle: (item: any, i, env: FormEnv) => (env.isEn ? item.label?.en : item.label?.ar) || item.key,
    itemBadges: (item: any) => (!item.visible ? <StatusBadge tone="default">مخفي / Hidden</StatusBadge> : null),
    item: [
      { kind: 'bi', key: 'label', label: bi('النص', 'Label'), max: 16, required: true },
      {
        kind: 'toggle',
        key: 'visible',
        label: bi('ظاهر', 'Visible'),
        lockedWhen: (item: any) => item.key === 'home' || item.key === 'account',
        lockedReason: bi('عنصر أساسي لا يمكن إخفاؤه.', 'Essential item that cannot be hidden.'),
      },
    ],
  },
];

/* ------------------------------------------------------------ §9 Branding */

const COLOR_FIELDS: Array<{ key: keyof typeof APPROVED_BRAND_COLORS; label: AdminLabel; against?: string; help?: AdminLabel; min?: number }> = [
  { key: 'primary', label: bi('اللون الرئيسي (الأزرار)', 'Primary (buttons)'), against: '#FFFFFF' },
  { key: 'primaryDark', label: bi('الرئيسي عند التمرير', 'Primary hover'), against: '#FFFFFF' },
  { key: 'secondary', label: bi('الثانوي (الروابط والنصوص)', 'Secondary (links & text)'), against: APPROVED_BRAND_COLORS.canvas },
  { key: 'gold', label: bi('الذهبي (الزخارف)', 'Gold (accents)'), against: APPROVED_BRAND_COLORS.canvas, min: 3 },
  { key: 'canvas', label: bi('خلفية الصفحة (فاتح)', 'Page background (light)'), against: APPROVED_BRAND_COLORS.ink },
  { key: 'surface', label: bi('خلفية البطاقات (فاتح)', 'Card background (light)'), against: APPROVED_BRAND_COLORS.ink },
  { key: 'canvasDark', label: bi('خلفية الصفحة (داكن)', 'Page background (dark)'), against: APPROVED_BRAND_COLORS.inkDark },
  { key: 'surfaceDark', label: bi('خلفية البطاقات (داكن)', 'Card background (dark)'), against: APPROVED_BRAND_COLORS.inkDark },
  { key: 'footer', label: bi('خلفية التذييل', 'Footer background'), against: '#FBFAF8' },
  { key: 'cardHoverBorder', label: bi('إطار البطاقة عند التمرير', 'Card hover border'), against: APPROVED_BRAND_COLORS.canvas, min: 3 },
  { key: 'iconLight', label: bi('الأيقونات (فاتح)', 'Icons (light)'), against: APPROVED_BRAND_COLORS.canvas, min: 3 },
  { key: 'iconDark', label: bi('الأيقونات (داكن)', 'Icons (dark)'), against: APPROVED_BRAND_COLORS.canvasDark, min: 3 },
];

function BrandingAside({ value }: { value: BrandingDoc }) {
  const { t } = useAdminT();
  const c = (key: keyof typeof APPROVED_BRAND_COLORS) =>
    (value.colors as unknown as Record<string, string | undefined>)[key] || APPROVED_BRAND_COLORS[key];
  const radius = value.radius === 'sharp' ? '4px' : value.radius === 'pill' ? '999px' : '12px';
  const button =
    value.buttonStyle === 'outline'
      ? { background: 'transparent', color: c('primary'), border: `1.5px solid ${c('primary')}` }
      : value.buttonStyle === 'soft'
        ? { background: `${c('primary')}1F`, color: c('primary'), border: '1.5px solid transparent' }
        : { background: c('primary'), color: '#FFFFFF', border: `1.5px solid ${c('primary')}` };
  return (
    <div className="space-y-3 rounded-xl border border-[#E3E8E4] bg-white p-4 dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
      <p className="text-[12.5px] font-bold">{t('معاينة الهوية (المسودة)', 'Identity preview (draft)')}</p>
      <div className="space-y-2 rounded-lg p-3" style={{ background: c('canvas') }}>
        <div className="rounded-lg p-3" style={{ background: c('surface'), border: `1px solid ${c('cardHoverBorder')}` }}>
          <p className="text-[13px] font-bold" style={{ color: APPROVED_BRAND_COLORS.ink }}>
            {value.name.ar || 'رِفاد'}
          </p>
          <p className="text-[12px]" style={{ color: c('secondary') }}>
            {value.tagline.ar || t('رابط ثانوي', 'Secondary link')}
          </p>
          <button type="button" className="mt-2 px-3 py-1.5 text-[12px] font-bold" style={{ ...button, borderRadius: radius }}>
            {t('زر رئيسي', 'Primary button')}
          </button>
        </div>
      </div>
      <div className="space-y-2 rounded-lg p-3" style={{ background: c('canvasDark') }}>
        <div className="rounded-lg p-3" style={{ background: c('surfaceDark') }}>
          <p className="text-[13px] font-bold" style={{ color: APPROVED_BRAND_COLORS.inkDark }}>
            {t('الوضع الداكن', 'Dark mode')}
          </p>
          <p className="text-[12px]" style={{ color: c('iconDark') }}>
            ★ ★ ★
          </p>
        </div>
      </div>
      <div className="rounded-lg p-3 text-[12px]" style={{ background: c('footer'), color: '#FBFAF8' }}>
        {t('التذييل', 'Footer')}
      </div>
    </div>
  );
}

const BRANDING_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'تُفحص الألوان تلقائياً لضمان وضوح القراءة (تباين 4.5:1 للنصوص والأزرار). يمكن العودة للون المعتمد بزر واحد.',
      'Colors are checked automatically for readability (4.5:1 for text and buttons). Each color can return to the approved value in one click.'
    ),
  },
  { kind: 'bi', key: 'name', label: bi('اسم المنصة', 'Platform name'), max: 40 },
  { kind: 'bi', key: 'tagline', label: bi('الشعار النصي', 'Tagline'), max: 80 },
  { kind: 'bi', key: 'description', label: bi('وصف مختصر', 'Short description'), max: 300, multiline: true },
  {
    kind: 'group',
    key: 'colors',
    label: bi('ألوان الهوية', 'Brand colors'),
    help: bi('اترك اللون فارغاً لاستخدام اللون المعتمد.', 'Leave a color empty to use the approved value.'),
    columns: 2,
    fields: COLOR_FIELDS.map((f) => ({
      kind: 'color' as const,
      key: f.key,
      label: f.label,
      allowEmpty: true,
      approved: APPROVED_BRAND_COLORS[f.key],
      contrastAgainst: f.against ? () => f.against! : undefined,
      minContrast: f.min ?? 4.5,
    })),
  },
  {
    kind: 'group',
    label: bi('لون شريط المتصفح', 'Browser theme color'),
    columns: 2,
    fields: [
      { kind: 'color', key: 'themeColorLight', label: bi('الوضع الفاتح', 'Light mode') },
      { kind: 'color', key: 'themeColorDark', label: bi('الوضع الداكن', 'Dark mode') },
    ],
  },
  {
    kind: 'group',
    label: bi('الأنماط', 'Styles'),
    columns: 2,
    fields: [
      {
        kind: 'select',
        key: 'typography',
        label: bi('الخط', 'Typography'),
        options: [
          { value: 'tajawal', label: bi('تجوّل (المعتمد)', 'Tajawal (approved)') },
          { value: 'ibm-plex', label: bi('IBM Plex Sans Arabic', 'IBM Plex Sans Arabic') },
          { value: 'cairo', label: bi('القاهرة', 'Cairo') },
        ],
      },
      {
        kind: 'select',
        key: 'radius',
        label: bi('استدارة الحواف', 'Corner radius'),
        options: [
          { value: 'rounded', label: bi('مستديرة (المعتمد)', 'Rounded (approved)') },
          { value: 'sharp', label: bi('حادة', 'Sharp') },
          { value: 'pill', label: bi('كبسولة', 'Pill') },
        ],
      },
      {
        kind: 'select',
        key: 'buttonStyle',
        label: bi('نمط الأزرار', 'Button style'),
        options: [
          { value: 'solid', label: bi('ممتلئ (المعتمد)', 'Solid (approved)') },
          { value: 'soft', label: bi('ناعم', 'Soft') },
          { value: 'outline', label: bi('بإطار', 'Outline') },
        ],
      },
    ],
  },
];

const LOGO_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'اترك أي خانة فارغة لاستخدام الشعار الرسمي المعتمد. استخدم صوراً شفافة (PNG أو WebP). يُختار الشعار المناسب تلقائياً للخلفيات الفاتحة والداكنة.',
      'Leave any slot empty to use the official approved logo. Use transparent PNG or WebP. The right logo is picked automatically for light and dark backgrounds.'
    ),
  },
  {
    kind: 'group',
    key: 'logos',
    label: bi('الشعارات', 'Logos'),
    columns: 2,
    fields: [
      { kind: 'image', key: 'primary', label: bi('الشعار الرئيسي', 'Primary logo'), folder: 'logos', builtinGroups: ['logo'], recommend: { width: 512, height: 128, note: bi('أفقي شفاف', 'Horizontal, transparent') } },
      { kind: 'image', key: 'lightBackground', label: bi('للخلفيات الفاتحة', 'For light backgrounds'), folder: 'logos', builtinGroups: ['logo'], recommend: { width: 512, height: 128 } },
      { kind: 'image', key: 'darkBackground', label: bi('للخلفيات الداكنة', 'For dark backgrounds'), folder: 'logos', builtinGroups: ['logo'], recommend: { width: 512, height: 128, note: bi('نسخة فاتحة اللون', 'Light-colored version') } },
      { kind: 'image', key: 'footer', label: bi('شعار التذييل', 'Footer logo'), folder: 'logos', builtinGroups: ['logo'], recommend: { width: 384, height: 96 } },
      { kind: 'image', key: 'symbol', label: bi('الرمز (أيقونة مربعة)', 'Symbol (square)'), folder: 'logos', builtinGroups: ['logo', 'icon'], recommend: { width: 256, height: 256 } },
    ],
  },
  {
    kind: 'group',
    label: bi('أيقونات المتصفح والتطبيق', 'Browser & app icons'),
    columns: 2,
    fields: [
      { kind: 'image', key: 'favicon', label: bi('أيقونة المتصفح (Favicon)', 'Favicon'), folder: 'icons', builtinGroups: ['icon'], recommend: { width: 48, height: 48 } },
      { kind: 'image', key: 'appleTouchIcon', label: bi('أيقونة أجهزة Apple', 'Apple touch icon'), folder: 'icons', builtinGroups: ['icon'], recommend: { width: 180, height: 180 } },
      { kind: 'image', key: 'pwaIcon192', label: bi('أيقونة التطبيق 192', 'App icon 192'), folder: 'icons', builtinGroups: ['icon'], recommend: { width: 192, height: 192 } },
      { kind: 'image', key: 'pwaIcon512', label: bi('أيقونة التطبيق 512', 'App icon 512'), folder: 'icons', builtinGroups: ['icon'], recommend: { width: 512, height: 512, note: bi('مع هامش آمن للأيقونات الدائرية', 'Keep a safe margin for round masks') } },
    ],
  },
];

/* ------------------------------------------------------------ §11 Pages */

const PAGE_ICON_OPTIONS = [
  { value: 'shield', label: bi('درع', 'Shield') },
  { value: 'check', label: bi('علامة صح', 'Check') },
  { value: 'file', label: bi('مستند', 'Document') },
  { value: 'lock', label: bi('قفل', 'Lock') },
  { value: 'search', label: bi('بحث', 'Search') },
  { value: 'heart', label: bi('قلب', 'Heart') },
  { value: 'dashboard', label: bi('لوحة', 'Dashboard') },
  { value: 'info', label: bi('معلومة', 'Info') },
];

const LEGAL_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    tone: 'warning',
    text: bi(
      'وثيقة قانونية: عند تعديلها يجب رفع رقم الإصدار وتحديث تاريخ السريان، ويُؤرشف الإصدار السابق تلقائياً عند النشر.',
      'Legal document: when you change it, bump the version and effective date; the previous version is archived automatically on publish.'
    ),
  },
  {
    kind: 'group',
    key: 'legal',
    label: bi('الإصدار القانوني', 'Legal version'),
    columns: 2,
    fields: [
      { kind: 'text', key: 'version', label: bi('رقم الإصدار', 'Version'), max: 20, dir: 'ltr', placeholder: '1.1' },
      { kind: 'date', key: 'effectiveDate', label: bi('تاريخ السريان', 'Effective date') },
      { kind: 'toggle', key: 'showVersion', label: bi('عرض الإصدار والإصدارات السابقة للزوار', 'Show version & previous versions to visitors') },
    ],
  },
  { kind: 'bi', key: 'eyebrow', label: bi('عنوان الصفحة', 'Page heading'), max: 160 },
  { kind: 'bi', key: 'summary', label: bi('ملخص (اختياري)', 'Summary (optional)'), max: 600, multiline: true, help: PLACEHOLDER_HELP },
  {
    kind: 'list',
    key: 'sections',
    label: bi('الأقسام', 'Sections'),
    idPrefix: 'sec',
    max: 20,
    duplicable: true,
    newItem: () => ({ id: newLocalId('sec'), icon: 'file', title: { ar: '', en: '' }, points: { ar: [], en: [] } }),
    addLabel: bi('إضافة قسم', 'Add section'),
    itemTitle: (s: any, i, env: FormEnv) => (env.isEn ? s.title?.en || s.title?.ar : s.title?.ar || s.title?.en) || `#${i + 1}`,
    item: [
      { kind: 'select', key: 'icon', label: bi('الأيقونة', 'Icon'), options: PAGE_ICON_OPTIONS },
      { kind: 'bi', key: 'title', label: bi('عنوان القسم', 'Section title'), max: 160 },
      { kind: 'biList', key: 'points', label: bi('النقاط', 'Points'), maxItems: 20 },
    ],
  },
  { kind: 'blocks', key: 'body', label: bi('محتوى إضافي منسق (اختياري)', 'Additional formatted content (optional)') },
  {
    kind: 'custom',
    render: ({ parent }) => {
      const archive = (parent?.legal?.archive || []) as Array<{ version: string; effectiveDate: string; archivedAt: string }>;
      if (!archive.length) return null;
      return (
        <div className="rounded-lg border border-[#E3E8E4] p-3 text-[12px]">
          <p className="font-bold">الإصدارات المؤرشفة / Archived versions</p>
          <ul className="mt-1 space-y-0.5 text-[#64716B]">
            {archive.map((a) => (
              <li key={`${a.version}-${a.archivedAt}`}>
                v{a.version} · {a.effectiveDate} · {a.archivedAt.slice(0, 10)}
              </li>
            ))}
          </ul>
        </div>
      );
    },
  },
];

const NUMBERED_ITEM = (label: AdminLabel, prefix: string, max: number): FieldSpec => ({
  kind: 'list',
  key: prefix === 'step' ? 'steps' : 'faqs',
  label,
  idPrefix: prefix,
  max,
  duplicable: true,
  newItem: () =>
    prefix === 'step'
      ? { id: newLocalId('step'), title: { ar: '', en: '' }, body: { ar: '', en: '' } }
      : { id: newLocalId('faq'), q: { ar: '', en: '' }, a: { ar: '', en: '' } },
  itemTitle: (item: any, i, env: FormEnv) => {
    const v = prefix === 'step' ? item.title : item.q;
    return (env.isEn ? v?.en || v?.ar : v?.ar || v?.en) || `#${i + 1}`;
  },
  item:
    prefix === 'step'
      ? [
          { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 120 },
          { kind: 'bi', key: 'body', label: bi('النص', 'Text'), max: 600, multiline: true },
        ]
      : [
          { kind: 'bi', key: 'q', label: bi('السؤال', 'Question'), max: 200 },
          { kind: 'bi', key: 'a', label: bi('الإجابة', 'Answer'), max: 1200, multiline: true, help: PLACEHOLDER_HELP },
        ],
});

const HOW_STEP_FIELDS = (key: 'buyerSteps' | 'sellerSteps' | 'breederSteps', label: AdminLabel): FieldSpec => ({
  kind: 'list',
  key,
  label,
  idPrefix: 'step',
  max: 8,
  min: 1,
  duplicable: true,
  newItem: () => ({ id: newLocalId('step'), title: { ar: '', en: '' }, body: { ar: '', en: '' }, actionLabel: { ar: '', en: '' }, target: '/' }),
  itemTitle: (s: any, i, env: FormEnv) => (env.isEn ? s.title?.en || s.title?.ar : s.title?.ar || s.title?.en) || `#${i + 1}`,
  item: [
    { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 120 },
    { kind: 'bi', key: 'body', label: bi('الشرح', 'Text'), max: 500, multiline: true },
    { kind: 'bi', key: 'actionLabel', label: bi('نص الزر', 'Button label'), max: 50 },
    { kind: 'link', key: 'target', label: bi('وجهة الزر', 'Button destination'), policy: 'plain' },
  ],
});

export function pagesSectionFields(section: string): FieldSpec[] {
  switch (section) {
    case 'about':
      return [
        {
          kind: 'group',
          key: 'about',
          fields: [
            { kind: 'note', text: bi('عنوان صفحة من نحن وصورتها يُداران من "بانرات الصفحات الداخلية".', 'The About banner title and image are managed in "Internal page banners".') },
            { kind: 'group', label: bi('قسم التعريف', 'Intro'), fields: [
              { kind: 'bi', key: 'meetTitle', label: bi('العنوان', 'Title'), max: 120 },
              { kind: 'bi', key: 'meetLead', label: bi('الفقرة الأولى', 'Lead paragraph'), max: 800, multiline: true },
              { kind: 'bi', key: 'meetBody', label: bi('الفقرة الثانية', 'Second paragraph'), max: 800, multiline: true },
              { kind: 'bi', key: 'meetCta', label: bi('نص الزر', 'Button label'), max: 50 },
            ] },
            NUMBERED_ITEM(bi('الخطوات المرقمة', 'Numbered steps'), 'step', 8),
            { kind: 'group', label: bi('قسم تجربة الجوال', 'Mobile showcase'), collapsible: true, fields: [
              { kind: 'bi', key: 'showcaseEyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 80 },
              { kind: 'bi', key: 'showcaseTitle', label: bi('العنوان', 'Title'), max: 120 },
              { kind: 'bi', key: 'showcaseText', label: bi('النص', 'Text'), max: 500, multiline: true },
              { kind: 'bi', key: 'showcasePhoneCaption', label: bi('نص إطار الجوال', 'Phone caption'), max: 120 },
              { kind: 'bi', key: 'showcasePhoneCta', label: bi('زر إطار الجوال', 'Phone button'), max: 40 },
              { kind: 'bi', key: 'showcasePrimaryCta', label: bi('الزر الأساسي', 'Primary button'), max: 40 },
              { kind: 'bi', key: 'showcaseSecondaryCta', label: bi('الزر الثانوي', 'Secondary button'), max: 40 },
              {
                kind: 'list',
                key: 'highlights',
                label: bi('المزايا', 'Highlights'),
                idPrefix: 'hl',
                max: 6,
                newItem: () => ({ id: newLocalId('hl'), icon: 'info', title: { ar: '', en: '' }, body: { ar: '', en: '' } }),
                itemTitle: (h: any, i, env: FormEnv) => (env.isEn ? h.title?.en || h.title?.ar : h.title?.ar || h.title?.en) || `#${i + 1}`,
                item: [
                  { kind: 'select', key: 'icon', label: bi('الأيقونة', 'Icon'), options: PAGE_ICON_OPTIONS },
                  { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 100 },
                  { kind: 'bi', key: 'body', label: bi('النص', 'Text'), max: 300, multiline: true },
                ],
              },
            ] },
            { kind: 'group', label: bi('الأسئلة الشائعة عن المنصة', 'About FAQ'), collapsible: true, fields: [
              { kind: 'bi', key: 'faqEyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 80 },
              { kind: 'bi', key: 'faqTitle', label: bi('العنوان', 'Title'), max: 120 },
              { kind: 'bi', key: 'faqIntro', label: bi('المقدمة', 'Intro'), max: 400, multiline: true },
              { kind: 'bi', key: 'faqNotFound', label: bi('نص "لم تجد الإجابة"', '"Not found" text'), max: 120 },
              { kind: 'bi', key: 'faqContactCta', label: bi('زر التواصل', 'Contact button'), max: 40 },
              NUMBERED_ITEM(bi('الأسئلة', 'Questions'), 'faq', 20),
            ] },
            { kind: 'group', label: bi('شريط الخطوة التالية', 'Next-step band'), collapsible: true, fields: [
              { kind: 'bi', key: 'ctaEyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 60 },
              { kind: 'bi', key: 'ctaTitle', label: bi('العنوان', 'Title'), max: 120 },
              { kind: 'bi', key: 'ctaPrimary', label: bi('الزر الأساسي', 'Primary button'), max: 40 },
              { kind: 'bi', key: 'ctaSecondary', label: bi('الزر الثانوي', 'Secondary button'), max: 40 },
            ] },
            { kind: 'blocks', key: 'body', label: bi('محتوى إضافي منسق (اختياري)', 'Additional formatted content (optional)') },
          ],
        },
      ];
    case 'rules':
    case 'privacy':
    case 'terms':
    case 'agreement':
      return [{ kind: 'group', key: section, fields: LEGAL_FIELDS }];
    case 'how':
      return [
        {
          kind: 'group',
          key: 'how',
          fields: [
            HOW_STEP_FIELDS('buyerSteps', bi('خطوات المشتري', 'Buyer steps')),
            HOW_STEP_FIELDS('sellerSteps', bi('خطوات البائع', 'Seller steps')),
            HOW_STEP_FIELDS('breederSteps', bi('خطوات المربي', 'Breeder steps')),
            { kind: 'bi', key: 'safetyTitle', label: bi('عنوان قواعد الشراء الآمن', 'Safe buying title'), max: 120, builtin: () => ({ ar: 'قواعد الشراء الآمن', en: '' }) },
            { kind: 'biList', key: 'safetyRules', label: bi('قواعد الشراء الآمن', 'Safe buying rules'), maxItems: 12 },
            { kind: 'blocks', key: 'body', label: bi('محتوى إضافي منسق (اختياري)', 'Additional formatted content (optional)') },
          ],
        },
      ];
    case 'help':
      return [
        {
          kind: 'group',
          key: 'help',
          fields: [
            {
              kind: 'note',
              text: bi(
                'أسئلة الصفحة العامة تُدار من مستند «مركز المساعدة» (تبويب مركز المساعدة). هذا القسم يتحكم في العناوين وأزرار التواصل فقط.',
                'Public FAQ content lives in the Help Center CMS document. This section controls page chrome (search placeholder, CTAs) only.'
              ),
            },
            { kind: 'bi', key: 'searchPlaceholder', label: bi('نص مربع البحث', 'Search placeholder'), max: 120 },
            { kind: 'bi', key: 'primaryCta', label: bi('الزر الأساسي', 'Primary button'), max: 50 },
            { kind: 'bi', key: 'secondaryCta', label: bi('الزر الثانوي', 'Secondary button'), max: 50 },
            { kind: 'bi', key: 'stillNeedTitle', label: bi('عنوان "لم تجد إجابة"', '"Still need help" title'), max: 120 },
            { kind: 'bi', key: 'stillNeedText', label: bi('نص "لم تجد إجابة"', '"Still need help" text'), max: 300, multiline: true },
            { kind: 'bi', key: 'stillNeedCta', label: bi('زر التواصل', 'Contact button'), max: 40 },
            { kind: 'blocks', key: 'body', label: bi('محتوى إضافي منسق (اختياري)', 'Additional formatted content (optional)') },
          ],
        },
      ];
    case 'promoOffer':
      return [
        {
          kind: 'group',
          key: 'promoOffer',
          fields: [
            {
              kind: 'note',
              tone: 'warning',
              text: bi(
                'هذا نص عرض فقط؛ قواعد الإعفاء والعمولة الفعلية تُدار من إعدادات العمولة. استخدم المتغيرات لعرض القيم الحقيقية. إضافة ادعاءات مالية جديدة تتطلب صلاحية المحتوى القانوني والمالي.',
                'Display copy only; the actual exemption and commission rules are managed in commission settings. Use placeholders for live values. New financial claims require the legal/financial permission.'
              ),
            },
            { kind: 'bi', key: 'title', label: bi('عنوان النافذة', 'Dialog title'), max: 120, help: PLACEHOLDER_HELP },
            { kind: 'bi', key: 'subtitle', label: bi('العنوان الفرعي', 'Subtitle'), max: 160 },
            { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 500, multiline: true },
            { kind: 'biList', key: 'bullets', label: bi('النقاط', 'Bullets'), maxItems: 8 },
            { kind: 'bi', key: 'pageCta', label: bi('زر صفحة العمولة', 'Commission page button'), max: 40 },
            { kind: 'bi', key: 'closeLabel', label: bi('زر الإغلاق', 'Close button'), max: 30 },
          ],
        },
      ];
    case 'contactQuick':
      return [
        {
          kind: 'group',
          key: 'contactQuick',
          fields: [
            { kind: 'toggle', key: 'visible', label: bi('إظهار شريط التواصل السريع في صفحة تواصل معنا', 'Show the quick-contact band on the contact page') },
            { kind: 'bi', key: 'eyebrow', label: bi('العنوان التمهيدي', 'Eyebrow'), max: 80, builtin: () => ({ ar: 'خدمة العملاء والدعم', en: 'Direct Support & Quick Access' }) },
            { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 160, builtin: () => ({ ar: 'هل لديك استفسار أو تحتاج مساعدة في إعلانك؟', en: 'Need Assistance or Ready to List Your Livestock?' }) },
            { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 300, multiline: true },
            { kind: 'bi', key: 'primaryCta', label: bi('الزر الأساسي', 'Primary button'), max: 40, builtin: () => ({ ar: 'تواصل معنا الآن', en: 'Contact Us' }) },
            { kind: 'bi', key: 'secondaryCta', label: bi('الزر الثانوي', 'Secondary button'), max: 40, builtin: () => ({ ar: 'مركز المساعدة', en: 'Post a Listing' }) },
          ],
        },
      ];
    case 'commissionNotice':
      return [
        {
          kind: 'group',
          key: 'commissionNotice',
          fields: [
            { kind: 'note', tone: 'warning', text: bi('تنبيه نصي يظهر أعلى صفحة العمولة. لا يغيّر حساب العمولة الفعلي.', 'A text notice at the top of the commission page. It does not change the actual commission calculation.') },
            { kind: 'toggle', key: 'enabled', label: bi('إظهار التنبيه', 'Show notice') },
            { kind: 'bi', key: 'text', label: bi('نص التنبيه', 'Notice text'), max: 400, multiline: true, help: PLACEHOLDER_HELP },
          ],
        },
      ];
    case 'notices':
      return [
        {
          kind: 'list',
          key: 'notices',
          label: bi('تنبيهات الصفحات', 'Page notices'),
          help: bi('شريط معلومات قصير يظهر أعلى الصفحات المختارة ضمن فترة العرض.', 'A short information strip shown at the top of selected pages within the display window.'),
          idPrefix: 'notice',
          archivable: true,
          duplicable: true,
          max: 10,
          newItem: () => ({
            id: newLocalId('notice'),
            status: 'active',
            enabled: true,
            pages: ['home'],
            tone: 'info',
            text: { ar: '', en: '' },
            link: { label: { ar: '', en: '' }, target: '' },
            startAt: null,
            endAt: null,
          }),
          addLabel: bi('إضافة تنبيه', 'Add notice'),
          itemTitle: (n: any, i, env: FormEnv) => (env.isEn ? n.text?.en || n.text?.ar : n.text?.ar || n.text?.en)?.slice(0, 60) || `#${i + 1}`,
          itemBadges: (n: any) => (
            <>
              {n.enabled ? <StatusBadge tone="published">مفعّل / On</StatusBadge> : <StatusBadge tone="default">متوقف / Off</StatusBadge>}
              {windowBadge(n)}
            </>
          ),
          item: [
            { kind: 'toggle', key: 'enabled', label: bi('مفعّل', 'Enabled') },
            {
              kind: 'select',
              key: 'tone',
              label: bi('النوع', 'Tone'),
              options: [
                { value: 'info', label: bi('معلومة', 'Info') },
                { value: 'warning', label: bi('تحذير', 'Warning') },
                { value: 'success', label: bi('نجاح', 'Success') },
              ],
            },
            { kind: 'bi', key: 'text', label: bi('النص', 'Text'), max: 300, multiline: true, required: true, help: PLACEHOLDER_HELP },
            { kind: 'group', key: 'link', label: bi('رابط (اختياري)', 'Link (optional)'), columns: 2, fields: CTA_FIELDS },
            { kind: 'pageScope', key: 'pages', label: bi('الصفحات', 'Pages'), options: PAGE_OPTIONS, allowAll: false },
            WINDOW_GROUP,
          ],
        },
      ];
    case 'copy':
      return [
        {
          kind: 'custom',
          render: ({ parent, onChange, env }) => <PageCopyEditor value={parent} onChange={onChange} env={env} />,
        },
      ];
    case 'emptyStates':
      return [
        {
          kind: 'group',
          key: 'emptyStates',
          fields: [
            { kind: 'bi', key: 'homeListingsTitle', label: bi('عنوان "لا توجد إعلانات"', '"No listings" title'), max: 160 },
            { kind: 'bi', key: 'homeListingsText', label: bi('نص "لا توجد إعلانات"', '"No listings" text'), max: 300, multiline: true },
            {
              kind: 'bi',
              key: 'homeListingsBreedTitle',
              label: bi('عنوان "لا توجد إعلانات لهذه السلالة"', '"No listings for breed" title'),
              max: 160,
              help: bi('استخدم {breed} لاسم السلالة.', 'Use {breed} for the breed name.'),
            },
          ],
        },
      ];
    default:
      return [];
  }
}

export const PAGES_SECTIONS: Array<{ id: string; label: AdminLabel; legal?: boolean; previewPath: string }> = [
  { id: 'about', label: bi('من نحن', 'About'), previewPath: '/about' },
  { id: 'how', label: bi('كيف يعمل السوق', 'How it works'), previewPath: '/how' },
  { id: 'help', label: bi('مركز المساعدة', 'Help center'), previewPath: '/help' },
  { id: 'rules', label: bi('شروط النشر', 'Listing rules'), legal: true, previewPath: '/rules' },
  { id: 'privacy', label: bi('سياسة الخصوصية', 'Privacy policy'), legal: true, previewPath: '/privacy' },
  { id: 'terms', label: bi('الشروط والأحكام', 'Terms'), legal: true, previewPath: '/terms' },
  { id: 'agreement', label: bi('اتفاقية الخدمة', 'Service agreement'), legal: true, previewPath: '/' },
  { id: 'promoOffer', label: bi('نافذة العرض الترويجي', 'Promo offer dialog'), previewPath: '/' },
  { id: 'contactQuick', label: bi('شريط التواصل السريع', 'Quick-contact band'), previewPath: '/contact' },
  { id: 'commissionNotice', label: bi('تنبيه صفحة العمولة', 'Commission page notice'), previewPath: '/commission' },
  { id: 'notices', label: bi('تنبيهات الصفحات', 'Page notices'), previewPath: '/' },
  { id: 'emptyStates', label: bi('رسائل الحالات الفارغة', 'Empty-state messages'), previewPath: '/' },
  { id: 'copy', label: bi('نصوص الصفحات الإضافية', 'Additional page text'), previewPath: '/services' },
];

/* ------------------------------------------------------------ §12 Catalog */

const catalogItemFields = (kind: 'category' | 'breed'): FieldSpec[] => [
  { kind: 'bi', key: 'name', label: bi('الاسم المعروض', 'Display name'), max: 60, help: bi('فارغ = الاسم الأصلي من الكتالوج.', 'Empty = original catalog name.') },
  { kind: 'bi', key: 'description', label: bi('وصف مختصر', 'Short description'), max: 400, multiline: true },
  {
    kind: 'group',
    columns: 2,
    fields: [
      { kind: 'image', key: 'image', label: bi('الصورة', 'Image'), folder: 'categories', builtinGroups: ['category'], recommend: kind === 'category' ? { width: 600, height: 600 } : { width: 800, height: 600 } },
      { kind: 'image', key: 'icon', label: bi('الأيقونة', 'Icon'), folder: 'icons', builtinGroups: ['icon'], recommend: { width: 128, height: 128 } },
    ],
  },
  {
    kind: 'group',
    columns: 2,
    fields: [
      { kind: 'number', key: 'order', label: bi('الترتيب', 'Order'), min: 0, max: 999 },
      { kind: 'toggle', key: 'visible', label: bi('ظاهر للزوار', 'Visible to visitors') },
      { kind: 'toggle', key: 'featured', label: bi('مميز', 'Featured') },
      { kind: 'toggle', key: 'archived', label: bi('مؤرشف (إخفاء من واجهات العرض)', 'Archived (hidden from showcases)') },
    ],
  },
  { kind: 'bi', key: 'seoTitle', label: bi('عنوان محركات البحث', 'SEO title'), max: 70 },
  { kind: 'bi', key: 'seoDescription', label: bi('وصف محركات البحث', 'SEO description'), max: 200 },
];

const HELP_STATUS_OPTIONS = HELP_PUBLISH_STATUSES.map((value) => ({
  value,
  label:
    value === 'draft'
      ? bi('مسودة', 'Draft')
      : value === 'published'
        ? bi('منشور', 'Published')
        : value === 'scheduled'
          ? bi('مجدول', 'Scheduled')
          : bi('مؤرشف', 'Archived'),
}));

function helpCategorySelectOptions(_parent: unknown, env: FormEnv) {
  const root = env.root as HelpCenterDoc;
  return (root.categories || []).map((c) => ({
    value: c.id,
    label: bi(c.title.ar || c.slug, c.title.en || c.slug),
  }));
}

function helpArticleCatalog(env: FormEnv, excludeId?: string) {
  const root = env.root as HelpCenterDoc;
  return (root.articles || [])
    .filter((a) => a.id !== excludeId)
    .map((a) => ({
      value: a.id,
      label: `${a.slug} — ${a.title.ar || a.title.en || a.id}`,
    }));
}

function newHelpSection(): HelpArticleSection {
  return { id: newLocalId('hc_sec'), heading: bi('', ''), paragraphs: { ar: [], en: [] } };
}

function newHelpStep(): HelpArticleStep {
  return { id: newLocalId('hc_step'), title: bi('', ''), body: bi('', '') };
}

function newHelpCategory(): HelpCategory {
  return {
    id: newLocalId('hc_cat'),
    slug: 'new-category',
    icon: 'info',
    order: 99,
    visible: true,
    title: bi('', ''),
    description: bi('', ''),
  };
}

function newHelpOnboardingStep(): HelpOnboardingStep {
  return {
    id: newLocalId('hc_ob'),
    enabled: true,
    tourId: 'first-listing',
    title: bi('', ''),
    body: bi('', ''),
    targetPath: '/help',
  };
}

function newHelpArticle(): HelpArticle {
  return {
    id: newLocalId('hc_art'),
    slug: 'new-article',
    categoryId: defaultHelpCenter().categories[0]?.id || 'hc_cat_start',
    status: 'draft',
    scheduledAt: null,
    title: bi('', ''),
    description: bi('', ''),
    sections: [],
    steps: [],
    videoUrl: '',
    relatedArticleIds: [],
    featureCta: { label: bi('', ''), target: '/help' },
    updatedAt: new Date().toISOString(),
  };
}

function newHelpFaq(): HelpFaqItem {
  const seed = defaultHelpCenter().faqs[0];
  return {
    ...seed,
    id: newLocalId('hc_faq'),
    status: 'draft',
    question: bi('', ''),
    answer: bi('', ''),
    order: 99,
  };
}

const HELP_TOUR_OPTIONS = HELP_ONBOARDING_TOUR_IDS.map((value) => ({
  value,
  label:
    value === 'first-listing'
      ? bi('أول إعلان', 'First listing')
      : value === 'account-center'
        ? bi('لوحة التحكم', 'Account center')
        : value === 'breeder-profile'
          ? bi('ملف المربي', 'Breeder profile')
          : bi('البحث والفلاتر', 'Search & filters'),
}));

const HELP_CENTER_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'المسودات والمؤرشف لا تظهر للزوار ولا في البحث ولا في مساعد الذكاء الاصطناعي. استخدم {{commission_rate}} في النص لعرض نسبة العمولة الحالية. معاينة المسودة من شريط النشر في الأعلى.',
      'Draft and archived items are hidden from visitors, search, and the AI assistant. Use {{commission_rate}} for the live commission rate. Preview drafts from the publish bar above.'
    ),
  },
  {
    kind: 'group',
    label: bi('الصفحة الرئيسية لمركز المساعدة', 'Help center homepage'),
    fields: [
      { kind: 'bi', key: 'homeTitle', label: bi('عنوان مركز المساعدة', 'Help center title'), max: 80 },
      { kind: 'bi', key: 'homeHeading', label: bi('عنوان الاستقبال', 'Welcome heading'), max: 120 },
      {
        kind: 'multiSelect',
        key: 'popularArticleIds',
        label: bi('مواضيع شائعة', 'Popular topics'),
        max: 12,
        options: (env) => helpArticleCatalog(env),
      },
    ],
  },
  {
    kind: 'list',
    key: 'categories',
    label: bi('فئات المساعدة', 'Help categories'),
    idPrefix: 'hc_cat',
    max: 16,
    duplicable: true,
    newItem: newHelpCategory,
    addLabel: bi('إضافة فئة', 'Add category'),
    itemTitle: (item: HelpCategory, i, env: FormEnv) =>
      (env.isEn ? item.title?.en || item.title?.ar : item.title?.ar || item.title?.en) || item.slug || `#${i + 1}`,
    item: [
      { kind: 'text', key: 'slug', label: bi('المعرّف (slug)', 'URL slug'), max: 80, dir: 'ltr' },
      { kind: 'select', key: 'icon', label: bi('الأيقونة', 'Icon'), options: PAGE_ICON_OPTIONS },
      { kind: 'number', key: 'order', label: bi('الترتيب', 'Order'), min: 0, max: 99 },
      { kind: 'toggle', key: 'visible', label: bi('ظاهرة للزوار', 'Visible to visitors') },
      { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 120 },
      { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 300, multiline: true },
    ],
  },
  {
    kind: 'list',
    key: 'articles',
    label: bi('المقالات والأدلة', 'Articles & guides'),
    idPrefix: 'hc_art',
    max: 80,
    duplicable: true,
    newItem: newHelpArticle,
    addLabel: bi('إضافة مقال', 'Add article'),
    itemTitle: (item: HelpArticle, i, env: FormEnv) =>
      (env.isEn ? item.title?.en || item.title?.ar : item.title?.ar || item.title?.en) || item.slug || `#${i + 1}`,
    itemBadges: (item: HelpArticle) => (
      <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted)]">{item.status}</span>
    ),
    item: [
      {
        kind: 'group',
        label: bi('النشر والتصنيف', 'Publishing & category'),
        columns: 2,
        fields: [
          { kind: 'text', key: 'slug', label: bi('المعرّف (slug)', 'URL slug'), max: 80, dir: 'ltr' },
          { kind: 'select', key: 'status', label: bi('الحالة', 'Status'), options: HELP_STATUS_OPTIONS },
          {
            kind: 'select',
            key: 'categoryId',
            label: bi('الفئة', 'Category'),
            options: helpCategorySelectOptions,
          },
          { kind: 'datetime', key: 'scheduledAt', label: bi('جدولة النشر (اختياري)', 'Schedule publish (optional)') },
          { kind: 'datetime', key: 'updatedAt', label: bi('آخر تحديث', 'Last updated') },
        ],
      },
      {
        kind: 'group',
        label: bi('العنوان والملخص', 'Title & summary'),
        fields: [
          { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 160, required: true },
          { kind: 'bi', key: 'description', label: bi('الوصف المختصر', 'Short description'), max: 400, multiline: true, help: PLACEHOLDER_HELP },
        ],
      },
      {
        kind: 'list',
        key: 'steps',
        label: bi('خطوات مرقّمة', 'Numbered steps'),
        idPrefix: 'hc_step',
        max: 12,
        duplicable: true,
        newItem: newHelpStep,
        addLabel: bi('إضافة خطوة', 'Add step'),
        itemTitle: (step: HelpArticleStep, i, env: FormEnv) =>
          (env.isEn ? step.title?.en || step.title?.ar : step.title?.ar || step.title?.en) || `#${i + 1}`,
        item: [
          { kind: 'bi', key: 'title', label: bi('عنوان الخطوة', 'Step title'), max: 120 },
          { kind: 'bi', key: 'body', label: bi('نص الخطوة', 'Step text'), max: 500, multiline: true, help: PLACEHOLDER_HELP },
        ],
      },
      {
        kind: 'list',
        key: 'sections',
        label: bi('أقسام المحتوى', 'Content sections'),
        idPrefix: 'hc_sec',
        max: 12,
        duplicable: true,
        newItem: newHelpSection,
        addLabel: bi('إضافة قسم', 'Add section'),
        itemTitle: (sec: HelpArticleSection, i, env: FormEnv) =>
          (env.isEn ? sec.heading?.en || sec.heading?.ar : sec.heading?.ar || sec.heading?.en) || `#${i + 1}`,
        item: [
          { kind: 'bi', key: 'heading', label: bi('عنوان القسم', 'Section heading'), max: 120 },
          {
            kind: 'blocks',
            key: 'paragraphs',
            label: bi('فقرات وقوائم وصورة (مكتبة الوسائط)', 'Paragraphs, lists & images (media library)'),
          },
        ],
      },
      {
        kind: 'group',
        label: bi('فيديو وروابط', 'Video & links'),
        columns: 2,
        fields: [
          {
            kind: 'text',
            key: 'videoUrl',
            label: bi('رابط فيديو خارجي (https)', 'External video URL (https)'),
            max: 500,
            dir: 'ltr',
            placeholder: 'https://…',
          },
          {
            kind: 'custom',
            render: ({ parent, onChange, env }) => {
              const article = parent as HelpArticle;
              const selected = article.relatedArticleIds || [];
              const opts = helpArticleCatalog(env, article.id);
              return (
                <fieldset className="space-y-2 rounded-lg border border-[#E3E8E4] px-3.5 pb-3.5 pt-2 dark:border-[var(--color-border)]">
                  <legend className="px-1 text-[12.5px] font-bold text-[#103D35] dark:text-[var(--color-ink)]">
                    {env.isEn ? 'Related articles' : 'مقالات ذات صلة'}
                  </legend>
                  {opts.length === 0 ? (
                    <p className="text-[11.5px] text-[#64716B]">{env.isEn ? 'Add more articles first.' : 'أضف مقالات أخرى أولاً.'}</p>
                  ) : (
                    <ul className="max-h-40 space-y-1 overflow-y-auto text-[12px]">
                      {opts.map((opt) => {
                        const on = selected.includes(opt.value);
                        return (
                          <li key={opt.value}>
                            <label className="inline-flex cursor-pointer items-start gap-2">
                              <input
                                type="checkbox"
                                className="accent-[#176B53] mt-0.5"
                                checked={on}
                                disabled={env.readOnly}
                                onChange={() => {
                                  const next = on ? selected.filter((id) => id !== opt.value) : [...selected, opt.value].slice(0, 8);
                                  onChange({ ...article, relatedArticleIds: next });
                                }}
                              />
                              <span className="break-all">{opt.label}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </fieldset>
              );
            },
          },
        ],
      },
      {
        kind: 'group',
        key: 'featureCta',
        label: bi('زر إجراء مميز', 'Feature call-to-action button'),
        collapsible: true,
        defaultOpen: false,
        fields: [
          { kind: 'bi', key: 'label', label: bi('نص الزر', 'Button label'), max: 50 },
          { kind: 'link', key: 'target', label: bi('وجهة الزر', 'Button destination'), policy: 'plain' },
        ],
      },
    ],
  },
  {
    kind: 'list',
    key: 'faqs',
    label: bi('الأسئلة الشائعة', 'FAQ'),
    idPrefix: 'hc_faq',
    max: 48,
    duplicable: true,
    newItem: newHelpFaq,
    addLabel: bi('إضافة سؤال', 'Add FAQ'),
    itemTitle: (item: HelpFaqItem, i, env: FormEnv) =>
      (env.isEn ? item.question?.en || item.question?.ar : item.question?.ar || item.question?.en) || `#${i + 1}`,
    item: [
      { kind: 'select', key: 'status', label: bi('الحالة', 'Status'), options: HELP_STATUS_OPTIONS },
      { kind: 'select', key: 'categoryId', label: bi('الفئة', 'Category'), options: helpCategorySelectOptions },
      { kind: 'datetime', key: 'scheduledAt', label: bi('جدولة النشر (اختياري)', 'Schedule publish (optional)') },
      { kind: 'bi', key: 'question', label: bi('السؤال', 'Question'), max: 200 },
      { kind: 'bi', key: 'answer', label: bi('الإجابة', 'Answer'), max: 800, multiline: true, help: PLACEHOLDER_HELP },
      { kind: 'number', key: 'order', label: bi('الترتيب', 'Order'), min: 0, max: 999 },
    ],
  },
  {
    kind: 'group',
    key: 'onboarding',
    label: bi('الإرشاد التفاعلي الخفيف', 'Lightweight onboarding coach'),
    collapsible: true,
    fields: [
      {
        kind: 'note',
        text: bi(
          'مواضع الجولات (إضافة إعلان، لوحة التحكم، إلخ) ثابتة في الكود لضمان الأمان — يمكنك تعديل النص والإظهار فقط.',
          'Tour placement (add listing, dashboard, etc.) is fixed in code for safety — you can edit copy and visibility only.'
        ),
      },
      { kind: 'toggle', key: 'enabled', label: bi('تفعيل الإرشاد', 'Enable onboarding coach') },
      {
        kind: 'list',
        key: 'steps',
        label: bi('خطوات الإرشاد', 'Onboarding steps'),
        idPrefix: 'hc_ob',
        max: 8,
        duplicable: false,
        fixed: true,
        newItem: newHelpOnboardingStep,
        itemTitle: (step: HelpOnboardingStep, i, env: FormEnv) =>
          (env.isEn ? step.title?.en || step.title?.ar : step.title?.ar || step.title?.en) || step.tourId || `#${i + 1}`,
        item: [
          { kind: 'toggle', key: 'enabled', label: bi('مفعّل', 'Enabled') },
          { kind: 'select', key: 'tourId', label: bi('الجولة', 'Tour'), options: HELP_TOUR_OPTIONS },
          { kind: 'text', key: 'targetPath', label: bi('مسار الصفحة (للمرجع فقط)', 'Page path (reference)'), max: 120, dir: 'ltr', readOnlyWhen: () => true },
          { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 120 },
          { kind: 'bi', key: 'body', label: bi('النص', 'Body'), max: 400, multiline: true },
        ],
      },
    ],
  },
];

const SHOWCASE_SLOT_OPTIONS = SHOWCASE_SLOTS.map((value) => ({
  value,
  label:
    value === 'breeders.illustrativeProfile'
      ? bi('صفحة المربين — ملف مراح توضيحي', 'Breeders — illustrative ranch profile')
      : value === 'breeders.illustrativeDeal'
        ? bi('صفحة المربين — بطاقة صفقة توضيحية', 'Breeders — illustrative deal card')
      : value === 'breeders.illustrativeStory'
        ? bi('صفحة المربين — اقتباس توضيحي', 'Breeders — illustrative quote')
        : value === 'marketplace.illustrativeListing'
          ? bi('السوق — إعلان توضيحي', 'Marketplace — illustrative listing')
          : value === 'camel.illustrativeSample'
            ? bi('الإبل — عينة توضيحية', 'Camels — illustrative sample')
            : bi('الحلال — عينة توضيحية', 'Livestock — illustrative sample'),
}));

function newShowcaseItem(): ShowcaseItem {
  const seed = defaultShowcases().items[0];
  return {
    ...seed,
    id: newLocalId('showcase'),
    visible: false,
    archived: false,
    title: bi('', ''),
    summary: bi('', ''),
    listingId: '',
    sellerUserId: '',
  };
}

const SHOWCASE_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'عروض توضيحية للزوار فقط (نموذج توضيحي). لا تُسجَّل كمبيعات مكتملة ولا تغيّر إيرادات لوحة الإدارة. موضع واحد ظاهر لكل خانة. اربط listingId بإعلان حقيقي عند الحاجة.',
      'Illustrative visitor samples only — not completed sales and no impact on admin revenue. One visible item per slot. Optionally link listingId to a real listing.'
    ),
  },
  {
    kind: 'list',
    key: 'items',
    label: bi('العروض التوضيحية', 'Illustrative showcases'),
    idPrefix: 'showcase',
    max: 12,
    duplicable: true,
    newItem: newShowcaseItem,
    addLabel: bi('إضافة عرض توضيحي', 'Add illustrative showcase'),
    itemTitle: (item: ShowcaseItem, i, env: FormEnv) =>
      (env.isEn ? item.title?.en || item.title?.ar : item.title?.ar || item.title?.en) || `#${i + 1}`,
    itemBadges: (item: ShowcaseItem) => (
      <>
        {item?.visible === false && <StatusBadge tone="default">مخفي / Hidden</StatusBadge>}
        {item?.archived && <StatusBadge tone="archived">مؤرشف / Archived</StatusBadge>}
      </>
    ),
    item: [
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'select', key: 'slot', label: bi('الموضع', 'Slot'), options: SHOWCASE_SLOT_OPTIONS },
          {
            kind: 'select',
            key: 'kind',
            label: bi('التصنيف', 'Kind'),
            options: [
              { value: 'camels', label: bi('إبل', 'Camels') },
              { value: 'livestock', label: bi('حلال', 'Livestock') },
              { value: 'general', label: bi('عام', 'General') },
            ],
          },
          { kind: 'toggle', key: 'visible', label: bi('ظاهر للزوار', 'Visible to visitors') },
          { kind: 'toggle', key: 'archived', label: bi('مؤرشف', 'Archived') },
        ],
      },
      { kind: 'bi', key: 'disclosure', label: bi('إفصاح النموذج', 'Sample disclosure'), max: 120 },
      { kind: 'bi', key: 'title', label: bi('العنوان', 'Title'), max: 120 },
      { kind: 'bi', key: 'summary', label: bi('ملخص', 'Summary'), max: 400, multiline: true },
      { kind: 'bi', key: 'body', label: bi('نص إضافي', 'Extra body'), max: 600, multiline: true },
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'bi', key: 'breedLabel', label: bi('السلالة', 'Breed label'), max: 80 },
          { kind: 'bi', key: 'city', label: bi('المدينة', 'City'), max: 80 },
          { kind: 'bi', key: 'headCount', label: bi('العدد', 'Head count'), max: 60 },
          { kind: 'bi', key: 'saleMode', label: bi('طريقة العرض', 'Sale mode label'), max: 80 },
          { kind: 'bi', key: 'inspectionNote', label: bi('ملاحظة المعاينة', 'Inspection note'), max: 120 },
          {
            kind: 'number',
            key: 'illustrativePriceSar',
            label: bi('سعر استرشادي (ر.س)', 'Indicative price (SAR)'),
            min: 0,
            max: 999999,
          },
        ],
      },
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'text', key: 'listingId', label: bi('معرّف الإعلان (اختياري)', 'Listing id (optional)'), max: 80 },
          { kind: 'text', key: 'sellerUserId', label: bi('معرّف البائع (اختياري)', 'Seller user id (optional)'), max: 80 },
        ],
      },
      { kind: 'image', key: 'image', label: bi('الصورة', 'Image'), folder: 'categories', builtinGroups: ['category'] },
      { kind: 'biList', key: 'specs', label: bi('نقاط توضيحية', 'Bullet points'), maxItems: 8 },
      { kind: 'bi', key: 'storyAttribution', label: bi('نسبة الاقتباس', 'Quote attribution'), max: 80 },
      { kind: 'bi', key: 'storyRole', label: bi('صفة الاقتباس', 'Quote role'), max: 100 },
    ],
  },
];

const CATALOG_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'هذه طبقة عرض فقط (الأسماء والصور والترتيب والظهور). إضافة الفئات والسلالات أو حذفها وبياناتها الأساسية تتم من قسم "التصنيفات والسلالات" — المصدر المعتمد الوحيد. الإعلانات المرتبطة لا تتأثر.',
      'Presentation layer only (names, images, order, visibility). Adding/removing categories and breeds and their core data happens in "Catalog" — the single authoritative source. Linked listings are not affected.'
    ),
  },
  {
    kind: 'record',
    key: 'categories',
    label: bi('الفئات', 'Categories'),
    searchable: true,
    entries: (env) => env.options.categories.map((c) => ({ key: c.value, label: c.label, hint: c.value })),
    defaultEntry: () => defaultCatalogItem(),
    entryBadges: (item: any) => (
      <>
        {item?.visible === false && <StatusBadge tone="default">مخفية / Hidden</StatusBadge>}
        {item?.archived && <StatusBadge tone="archived">مؤرشفة / Archived</StatusBadge>}
        {item?.featured && <StatusBadge tone="published">مميزة / Featured</StatusBadge>}
      </>
    ),
    item: catalogItemFields('category'),
  },
  {
    kind: 'record',
    key: 'breeds',
    label: bi('السلالات', 'Breeds'),
    searchable: true,
    entries: (env) => env.options.breeds.map((b) => ({ key: b.value, label: b.label, hint: b.value })),
    defaultEntry: () => defaultCatalogItem(),
    entryBadges: (item: any) => (
      <>
        {item?.visible === false && <StatusBadge tone="default">مخفية / Hidden</StatusBadge>}
        {item?.archived && <StatusBadge tone="archived">مؤرشفة / Archived</StatusBadge>}
        {item?.featured && <StatusBadge tone="published">مميزة / Featured</StatusBadge>}
      </>
    ),
    item: catalogItemFields('breed'),
  },
];

/* ------------------------------------------------------------ §13 Offerings */

const PLAN_LABELS: Record<string, AdminLabel> = {
  start: bi('باقة البداية', 'Start plan'),
  pro: bi('باقة برو', 'Pro plan'),
  max: bi('باقة ماكس', 'Max plan'),
};

const OFFERINGS_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    tone: 'warning',
    text: bi(
      'تُدار هنا طريقة عرض الباقات والخدمات فقط. الأسعار وحدود الباقات وصلاحياتها الفعلية والعمولة لا تُعدّل من نظام المحتوى وتبقى في إعدادات النظام المعتمدة.',
      'Only how plans and services are presented is managed here. Prices, plan limits/entitlements and commission are not editable from the CMS and stay in the authoritative system settings.'
    ),
  },
  {
    kind: 'record',
    key: 'plans',
    label: bi('الباقات', 'Plans'),
    entries: (env) => PLAN_KEYS.map((key) => ({ key, label: env.isEn ? PLAN_LABELS[key].en : PLAN_LABELS[key].ar })),
    entryBadges: (plan: any) => (
      <>
        {plan?.recommended && <StatusBadge tone="published">موصى بها / Recommended</StatusBadge>}
        {plan?.visible === false && <StatusBadge tone="default">مخفية / Hidden</StatusBadge>}
      </>
    ),
    item: [
      {
        kind: 'group',
        columns: 2,
        fields: [
          { kind: 'toggle', key: 'visible', label: bi('ظاهرة', 'Visible') },
          { kind: 'toggle', key: 'recommended', label: bi('موصى بها (باقة واحدة فقط)', 'Recommended (one plan only)') },
          { kind: 'number', key: 'order', label: bi('الترتيب', 'Order'), min: 0, max: 99 },
        ],
      },
      { kind: 'bi', key: 'name', label: bi('اسم الباقة', 'Plan name'), max: 50 },
      { kind: 'bi', key: 'highlightLabel', label: bi('شارة التمييز', 'Highlight badge'), max: 30 },
      { kind: 'bi', key: 'description', label: bi('وصف مختصر (اختياري)', 'Short description (optional)'), max: 300, multiline: true },
      { kind: 'biList', key: 'coreFeatures', label: bi('المزايا الأساسية', 'Core features'), maxItems: 15 },
      { kind: 'biList', key: 'extraFeatures', label: bi('مزايا إضافية (تظهر عند التوسيع)', 'Extra features (shown when expanded)'), maxItems: 15 },
      { kind: 'bi', key: 'ctaLabel', label: bi('نص الزر للأعضاء', 'Button label (members)'), max: 40 },
      { kind: 'bi', key: 'ctaLabelGuest', label: bi('نص الزر للزوار', 'Button label (guests)'), max: 40 },
    ],
  },
  {
    kind: 'list',
    key: 'services',
    label: bi('الخدمات والأدوات', 'Services & tools'),
    idPrefix: 'srv',
    max: 16,
    duplicable: true,
    newItem: () => ({
      id: newLocalId('srv'),
      kicker: { ar: '', en: '' },
      title: { ar: '', en: '' },
      description: { ar: '', en: '' },
      points: { ar: [], en: [] },
      ctaLabel: { ar: '', en: '' },
      target: '/services',
      icon: 'plus',
      audiences: ['buy'],
      visible: true,
    }),
    addLabel: bi('إضافة خدمة', 'Add service'),
    itemTitle: (s: any, i, env: FormEnv) => (env.isEn ? s.title?.en || s.title?.ar : s.title?.ar || s.title?.en) || `#${i + 1}`,
    itemBadges: (s: any) => (!s.visible ? <StatusBadge tone="default">مخفية / Hidden</StatusBadge> : null),
    item: [
      { kind: 'toggle', key: 'visible', label: bi('ظاهرة', 'Visible') },
      { kind: 'bi', key: 'kicker', label: bi('العنوان التمهيدي', 'Kicker'), max: 80 },
      { kind: 'bi', key: 'title', label: bi('اسم الخدمة', 'Service title'), max: 100, required: true },
      { kind: 'bi', key: 'description', label: bi('الوصف', 'Description'), max: 320, multiline: true },
      { kind: 'biList', key: 'points', label: bi('النقاط', 'Points'), maxItems: 6 },
      { kind: 'bi', key: 'ctaLabel', label: bi('نص الزر', 'Button label'), max: 50 },
      { kind: 'link', key: 'target', label: bi('وجهة الزر', 'Button destination'), policy: 'plain', allowEmpty: false },
      {
        kind: 'select',
        key: 'icon',
        label: bi('الأيقونة', 'Icon'),
        options: [
          { value: 'scale', label: bi('ميزان', 'Scale') },
          { value: 'calendar', label: bi('تقويم', 'Calendar') },
          { value: 'calculator', label: bi('حاسبة', 'Calculator') },
          { value: 'wheat', label: bi('أعلاف', 'Wheat') },
          { value: 'truck', label: bi('شاحنة', 'Truck') },
          { value: 'book', label: bi('كتاب', 'Book') },
          { value: 'badge', label: bi('شارة', 'Badge') },
          { value: 'plus', label: bi('إضافة', 'Plus') },
        ],
      },
      {
        kind: 'checkboxes',
        key: 'audiences',
        label: bi('الفئات المستهدفة', 'Audiences'),
        options: [
          { value: 'buy', label: bi('المشتري', 'Buyer') },
          { value: 'sell', label: bi('البائع', 'Seller') },
          { value: 'breed', label: bi('المربي', 'Breeder') },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------ §14 Footer & contact */

const FOOTER_LINK_ITEM: FieldSpec[] = [
  { kind: 'toggle', key: 'visible', label: bi('ظاهر', 'Visible') },
  { kind: 'bi', key: 'label', label: bi('نص الرابط', 'Link text'), max: 60, required: true },
  { kind: 'link', key: 'target', label: bi('الوجهة', 'Destination'), policy: 'plain', allowEmpty: false },
];

const FOOTER_FIELDS: FieldSpec[] = [
  { kind: 'bi', key: 'description', label: bi('وصف المنصة في التذييل', 'Footer description'), max: 400, multiline: true },
  { kind: 'bi', key: 'copyright', label: bi('نص حقوق النشر', 'Copyright'), max: 160 },
  {
    kind: 'group',
    label: bi('الخيارات', 'Options'),
    columns: 2,
    fields: [
      {
        kind: 'select',
        key: 'logoVariant',
        label: bi('شعار التذييل', 'Footer logo'),
        options: [
          { value: 'footer', label: bi('شعار التذييل (المعتمد)', 'Footer logo (approved)') },
          { value: 'darkBackground', label: bi('شعار الخلفيات الداكنة', 'Dark-background logo') },
          { value: 'auto', label: bi('تلقائي', 'Automatic') },
        ],
      },
      { kind: 'toggle', key: 'showContactIcons', label: bi('أيقونات التواصل', 'Contact icons') },
      { kind: 'toggle', key: 'showSocialLinks', label: bi('روابط التواصل الاجتماعي', 'Social links') },
      { kind: 'toggle', key: 'showAddress', label: bi('العنوان', 'Address') },
      { kind: 'toggle', key: 'showPatternBackground', label: bi('الزخرفة السعودية في الخلفية', 'Saudi pattern background') },
    ],
  },
  {
    kind: 'list',
    key: 'groups',
    label: bi('مجموعات الروابط', 'Link groups'),
    idPrefix: 'group',
    max: 8,
    removable: (g: any) => g.kind === 'links',
    newItem: () => ({ id: newLocalId('group'), kind: 'links', title: { ar: '', en: '' }, altTitle: { ar: '', en: '' }, visible: true, links: [] }),
    addLabel: bi('إضافة مجموعة روابط', 'Add link group'),
    itemTitle: (g: any, i, env: FormEnv) => (env.isEn ? g.title?.en || g.title?.ar : g.title?.ar || g.title?.en) || `#${i + 1}`,
    itemBadges: (g: any) => (
      <>
        {g.kind === 'breeds' && <StatusBadge tone="legacy">سلالات تلقائية / Auto breeds</StatusBadge>}
        {g.kind === 'account' && <StatusBadge tone="legacy">روابط الحساب / Account</StatusBadge>}
        {!g.visible && <StatusBadge tone="default">مخفية / Hidden</StatusBadge>}
      </>
    ),
    item: [
      {
        kind: 'toggle',
        key: 'visible',
        label: bi('ظاهرة', 'Visible'),
        lockedWhen: (g: any) => g.kind === 'account',
        lockedReason: bi('روابط الحساب أساسية (تعتمد على دور المستخدم).', 'Account links are essential (role-aware).'),
      },
      { kind: 'bi', key: 'title', label: bi('عنوان المجموعة', 'Group title'), max: 50 },
      { kind: 'when', test: (g: any) => g.kind === 'account', fields: [{ kind: 'bi', key: 'altTitle', label: bi('العنوان للأعضاء المسجلين', 'Title for signed-in members'), max: 50 }] },
      { kind: 'when', test: (g: any) => g.kind === 'breeds', fields: [{ kind: 'note', text: bi('تُعرض أشهر 5 سلالات تلقائياً مع أسمائها من صفحة الفئات والسلالات.', 'The top 5 breeds are listed automatically using catalog names.') }] },
      { kind: 'when', test: (g: any) => g.kind === 'account', fields: [{ kind: 'note', text: bi('روابط الحساب تتغير تلقائياً حسب دور الزائر ولا تُعدّل يدوياً.', 'Account links adapt automatically to the visitor role and are not edited manually.') }] },
      {
        kind: 'when',
        test: (g: any) => g.kind === 'links',
        fields: [
          {
            kind: 'list',
            key: 'links',
            label: bi('الروابط', 'Links'),
            idPrefix: 'link',
            max: 12,
            duplicable: true,
            newItem: () => ({ id: newLocalId('link'), label: { ar: '', en: '' }, target: '/', visible: true }),
            addLabel: bi('إضافة رابط', 'Add link'),
            itemTitle: (l: any, i, env: FormEnv) => (env.isEn ? l.label?.en || l.label?.ar : l.label?.ar || l.label?.en) || `#${i + 1}`,
            item: FOOTER_LINK_ITEM,
          },
        ],
      },
    ],
  },
  {
    kind: 'list',
    key: 'legalLinks',
    label: bi('الروابط القانونية أسفل التذييل', 'Bottom legal links'),
    help: bi('روابط الخصوصية والشروط إلزامية. رابط "اتفاقية الخدمة" يفتح نافذة الاتفاقية.', 'Privacy and terms are mandatory. "Service agreement" opens the agreement dialog.'),
    idPrefix: 'link',
    max: 8,
    removable: (l: any) => !['privacy', 'terms', 'agreement'].includes(l.id),
    newItem: () => ({ id: newLocalId('link'), label: { ar: '', en: '' }, target: '/', visible: true }),
    addLabel: bi('إضافة رابط', 'Add link'),
    itemTitle: (l: any, i, env: FormEnv) => (env.isEn ? l.label?.en || l.label?.ar : l.label?.ar || l.label?.en) || `#${i + 1}`,
    item: [
      {
        kind: 'toggle',
        key: 'visible',
        label: bi('ظاهر', 'Visible'),
        lockedWhen: (l: any) => l.id === 'privacy' || l.id === 'terms',
        lockedReason: bi('رابط إلزامي.', 'Mandatory link.'),
      },
      { kind: 'bi', key: 'label', label: bi('نص الرابط', 'Link text'), max: 60, required: true },
      { kind: 'when', test: (l: any) => l.id !== 'agreement', fields: [{ kind: 'link', key: 'target', label: bi('الوجهة', 'Destination'), policy: 'plain', allowEmpty: false }] },
    ],
  },
];

const CONTACT_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    tone: 'warning',
    text: bi(
      'تأكد من تحديث أرقام التواصل الرسمية؛ القيم الحالية هي القيم المعتمدة سابقاً في الموقع. تُستخدم هذه البيانات في التذييل وصفحة تواصل معنا والنصوص التي تحتوي {{phone}} و{{email}}.',
      'Make sure the official contact details are current; the existing values are the ones previously shown on the site. They feed the footer, contact page and any text using {{phone}} and {{email}}.'
    ),
  },
  {
    kind: 'group',
    columns: 2,
    fields: [
      { kind: 'text', key: 'phone', label: bi('رقم الهاتف', 'Phone'), max: 24, dir: 'ltr', inputType: 'tel', help: bi('أرقام فقط مع + أو مسافات.', 'Digits with optional + or spaces.') },
      { kind: 'text', key: 'phoneDisplay', label: bi('طريقة عرض الرقم', 'Phone display'), max: 30, dir: 'ltr' },
      { kind: 'text', key: 'whatsapp', label: bi('رقم واتساب (دولي بدون +)', 'WhatsApp (international, no +)'), max: 20, dir: 'ltr', inputType: 'tel' },
      { kind: 'text', key: 'email', label: bi('البريد الإلكتروني', 'Email'), max: 120, dir: 'ltr', inputType: 'email' },
      { kind: 'text', key: 'secondaryEmail', label: bi('بريد إضافي (اختياري)', 'Secondary email (optional)'), max: 120, dir: 'ltr', inputType: 'email' },
    ],
  },
  { kind: 'bi', key: 'supportHours', label: bi('أوقات الدعم', 'Support hours'), max: 120, help: bi('يُعرض بكل لغة فقط إذا كُتب بها.', 'Shown in each language only when written in it.') },
  { kind: 'bi', key: 'address', label: bi('العنوان (اختياري)', 'Address (optional)'), max: 200 },
  {
    kind: 'list',
    key: 'social',
    label: bi('حسابات التواصل الاجتماعي', 'Social accounts'),
    idPrefix: 'social',
    max: 8,
    newItem: () => ({ id: newLocalId('social'), platform: 'x', url: 'https://x.com/', visible: true }),
    addLabel: bi('إضافة حساب', 'Add account'),
    itemTitle: (s: any) => `${s.platform} — ${s.url}`,
    item: [
      { kind: 'toggle', key: 'visible', label: bi('ظاهر', 'Visible') },
      {
        kind: 'select',
        key: 'platform',
        label: bi('المنصة', 'Platform'),
        options: [
          { value: 'x', label: bi('إكس (تويتر)', 'X (Twitter)') },
          { value: 'instagram', label: bi('إنستغرام', 'Instagram') },
          { value: 'snapchat', label: bi('سناب شات', 'Snapchat') },
          { value: 'tiktok', label: bi('تيك توك', 'TikTok') },
          { value: 'youtube', label: bi('يوتيوب', 'YouTube') },
          { value: 'facebook', label: bi('فيسبوك', 'Facebook') },
          { value: 'linkedin', label: bi('لينكد إن', 'LinkedIn') },
        ],
      },
      { kind: 'text', key: 'url', label: bi('رابط الحساب (https)', 'Account URL (https)'), max: 300, dir: 'ltr', help: bi('يجب أن يطابق نطاق المنصة المختارة.', 'Must match the selected platform domain.') },
    ],
  },
];

/* ------------------------------------------------------------ §16 SEO */

const SEO_PAGE_FIELDS: FieldSpec[] = [
  { kind: 'bi', key: 'title', label: bi('عنوان الصفحة', 'Page title'), max: 70, help: bi('يُفضّل 60 حرفاً أو أقل. فارغ = العنوان المعتمد.', '60 characters or fewer recommended. Empty = approved title.') },
  { kind: 'bi', key: 'description', label: bi('الوصف', 'Meta description'), max: 200, multiline: true, help: bi('يُفضّل 160 حرفاً أو أقل.', '160 characters or fewer recommended.') },
  { kind: 'bi', key: 'ogTitle', label: bi('عنوان المشاركة', 'Share title'), max: 90 },
  { kind: 'bi', key: 'ogDescription', label: bi('وصف المشاركة', 'Share description'), max: 200 },
  { kind: 'image', key: 'ogImage', label: bi('صورة المشاركة', 'Share image'), folder: 'seo', builtinGroups: ['logo', 'hero', 'banner'], recommend: { width: 1200, height: 630 } },
  { kind: 'text', key: 'canonicalPath', label: bi('الرابط الأساسي (اختياري)', 'Canonical path (optional)'), max: 120, dir: 'ltr', placeholder: '/pricing', help: bi('مسار داخلي بدون معاملات.', 'Internal path without query.') },
  { kind: 'toggle', key: 'index', label: bi('السماح بالأرشفة في محركات البحث', 'Allow search-engine indexing'), help: bi('عند الإيقاف تُستبعد الصفحة من خريطة الموقع وتُضاف لها noindex.', 'When off, the page is removed from the sitemap and gets noindex.') },
];

const SEO_FIELDS: FieldSpec[] = [
  {
    kind: 'group',
    key: 'global',
    label: bi('الإعدادات العامة', 'Global settings'),
    fields: [
      { kind: 'bi', key: 'siteName', label: bi('اسم الموقع', 'Site name'), max: 40 },
      { kind: 'bi', key: 'titleSuffix', label: bi('لاحقة العنوان', 'Title suffix'), max: 40 },
      { kind: 'bi', key: 'defaultDescription', label: bi('الوصف الافتراضي', 'Default description'), max: 200, multiline: true },
      { kind: 'image', key: 'ogImage', label: bi('صورة المشاركة الافتراضية', 'Default share image'), folder: 'seo', builtinGroups: ['logo', 'hero', 'banner'], recommend: { width: 1200, height: 630 } },
      {
        kind: 'select',
        key: 'twitterCard',
        label: bi('نوع بطاقة إكس', 'X card type'),
        options: [
          { value: 'summary_large_image', label: bi('صورة كبيرة', 'Large image') },
          { value: 'summary', label: bi('ملخص', 'Summary') },
        ],
      },
    ],
  },
  {
    kind: 'record',
    key: 'pages',
    label: bi('إعدادات كل صفحة', 'Per-page settings'),
    searchable: true,
    entries: (env) => SEO_PAGE_KEYS.map((key) => ({ key, label: env.isEn ? CMS_PAGE_LABELS[key]?.en || key : CMS_PAGE_LABELS[key]?.ar || key })),
    entryBadges: (page: any) => (
      <>
        {page && page.index === false && <StatusBadge tone="failed">noindex</StatusBadge>}
        {page && (page.title?.ar || page.title?.en) && <StatusBadge tone="draft">مخصص / Custom</StatusBadge>}
      </>
    ),
    item: SEO_PAGE_FIELDS,
  },
];

/* ------------------------------------------------------------ §18 Responsive */

const RESPONSIVE_FIELDS: FieldSpec[] = [
  {
    kind: 'note',
    text: bi(
      'خيارات عرض آمنة ومحدودة للجوال والجهاز اللوحي. لا تتجاوز التصميم المعتمد ولا تسبب تمدداً أفقياً.',
      'Safe, limited presentation options for phones and tablets. They stay within the approved design and never cause horizontal overflow.'
    ),
  },
  {
    kind: 'group',
    key: 'heroImageHeight',
    label: bi('ارتفاع البانر الرئيسي', 'Home hero height'),
    columns: 2,
    fields: [
      { kind: 'select', key: 'mobile', label: bi('الجوال', 'Mobile'), options: HEIGHT_OPTIONS },
      { kind: 'select', key: 'tablet', label: bi('الجهاز اللوحي', 'Tablet'), options: HEIGHT_OPTIONS },
    ],
  },
  {
    kind: 'group',
    label: bi('شبكة الإعلانات في الرئيسية', 'Home listings grid'),
    columns: 2,
    fields: [
      {
        kind: 'select',
        key: 'listingGridMobile',
        label: bi('على الجوال', 'On mobile'),
        options: [
          { value: 'single', label: bi('عمود واحد (المعتمد)', 'Single column (approved)') },
          { value: 'double', label: bi('عمودان للشاشات ≥ 360px', 'Two columns on ≥ 360px') },
        ],
      },
      {
        kind: 'select',
        key: 'listingGridTablet',
        label: bi('على الجهاز اللوحي', 'On tablet'),
        options: [
          { value: 'two', label: bi('عمودان (المعتمد)', 'Two columns (approved)') },
          { value: 'three', label: bi('ثلاثة أعمدة', 'Three columns') },
        ],
      },
    ],
  },
  {
    kind: 'select',
    key: 'mobileTypography',
    label: bi('حجم النصوص على الجوال', 'Mobile text size'),
    options: [
      { value: 'standard', label: bi('قياسي (المعتمد)', 'Standard (approved)') },
      { value: 'comfortable', label: bi('مريح (أكبر قليلاً)', 'Comfortable (slightly larger)') },
    ],
  },
  {
    kind: 'select',
    key: 'bottomNavLabels',
    label: bi('نصوص شريط التنقل السفلي', 'Bottom navigation labels'),
    options: [
      { value: 'show', label: bi('إظهار (المعتمد)', 'Show (approved)') },
      { value: 'hide', label: bi('إخفاء بصرياً (تبقى لقارئات الشاشة)', 'Hide visually (kept for screen readers)') },
    ],
  },
  { kind: 'toggle', key: 'compactMobileAnnouncement', label: bi('شريط إعلان مدمج على الجوال', 'Compact announcement bar on mobile') },
];

/* ------------------------------------------------------------ Registry */

export const CMS_SUBPAGES: CmsSubpageDef[] = [
  {
    id: 'overview',
    label: bi('نظرة عامة', 'Overview'),
    description: bi('حالة كل أقسام المحتوى والمسودات والجدولة وآخر التغييرات.', 'Status of every content area, drafts, schedules and recent changes.'),
    keywords: 'dashboard status حالة ملخص',
  },
  {
    id: 'announcements',
    label: bi('الإعلانات الترويجية', 'Promotional announcements'),
    description: bi('الشريط الإعلاني أعلى الموقع: النص والزر والألوان والجدولة والأجهزة والصفحات.', 'The top announcement bar: text, button, colors, schedule, devices and pages.'),
    docKey: 'announcements',
    previewPath: '/',
    fields: ANNOUNCEMENT_FIELDS,
    aside: (value) => <AnnouncementsAside value={value} />,
    keywords: 'announcement bar promo offer banner شريط عرض ترويجي',
  },
  {
    id: 'hero',
    label: bi('بانرات الصفحة الرئيسية', 'Homepage banners'),
    description: bi('شرائح البانر الرئيسي وصورها لكل جهاز ونقطة التركيز والحركة.', 'Hero slides, per-device images, focal points and motion.'),
    docKey: 'homeHero',
    previewPath: '/',
    fields: HERO_FIELDS,
    keywords: 'hero slider carousel slide شرائح بانر صور',
  },
  {
    id: 'inner-banners',
    label: bi('بانرات الصفحات الداخلية', 'Internal page banners'),
    description: bi('الخلفية المشتركة للصفحات الداخلية ونص وصورة كل صفحة.', 'Shared inner-page background and per-page text and image.'),
    docKey: 'innerBanners',
    previewPath: '/pricing',
    fields: INNER_BANNER_FIELDS,
    keywords: 'inner banner header page title خلفية عنوان الصفحة',
  },
  {
    id: 'home-sections',
    label: bi('أقسام الصفحة الرئيسية', 'Homepage sections'),
    description: bi('ترتيب وإظهار ونصوص أقسام الرئيسية وإضافة أقسام مخصصة.', 'Order, visibility and copy of home sections, plus custom sections.'),
    docKey: 'homeSections',
    previewPath: '/',
    fields: HOME_SECTION_FIELDS,
    keywords: 'sections order layout faq newsletter ticker أقسام ترتيب',
  },
  {
    id: 'navigation',
    label: bi('التنقل والقوائم الكبيرة', 'Navigation & mega menus'),
    description: bi('روابط القائمة العلوية والقوائم المنسدلة وشريط الجوال السفلي.', 'Header links, mega menus and the mobile bottom bar.'),
    docKey: 'navigation',
    previewPath: '/',
    fields: NAV_FIELDS,
    keywords: 'menu header mega bottom nav قائمة روابط',
  },
  {
    id: 'branding',
    label: bi('الهوية البصرية', 'Branding & visual identity'),
    description: bi('اسم المنصة والألوان والخطوط وأنماط الأزرار مع فحص التباين.', 'Name, colors, fonts and button styles with contrast checks.'),
    docKey: 'branding',
    previewPath: '/',
    fields: BRANDING_FIELDS,
    aside: (value) => <BrandingAside value={value} />,
    keywords: 'colors font typography theme ألوان خط',
  },
  {
    id: 'logos',
    label: bi('الشعارات والأيقونات', 'Logos & icons'),
    description: bi('الشعارات للخلفيات الفاتحة والداكنة والتذييل وأيقونات المتصفح والتطبيق.', 'Logos for light/dark backgrounds and footer, plus browser and app icons.'),
    docKey: 'branding',
    previewPath: '/',
    fields: LOGO_FIELDS,
    keywords: 'logo favicon icon pwa شعار أيقونة',
  },
  {
    id: 'pages',
    label: bi('الصفحات والمحتوى النصي', 'Pages & textual content'),
    description: bi('من نحن، السياسات، كيف يعمل السوق، المساعدة، التنبيهات والنصوص العامة.', 'About, policies, how it works, help, notices and general copy.'),
    docKey: 'pages',
    previewPath: '/about',
    legalNote: true,
    keywords: 'about privacy terms rules help how notice faq من نحن خصوصية شروط',
  },
  {
    id: 'media',
    label: bi('مكتبة الوسائط', 'Media library'),
    description: bi('رفع الصور واستبدالها ونصوصها البديلة وأماكن استخدامها.', 'Upload and replace images, alt text and usage.'),
    keywords: 'images upload photos صور رفع وسائط',
  },
  {
    id: 'catalog',
    label: bi('الفئات والسلالات', 'Categories & breeds'),
    description: bi('أسماء وصور وترتيب وظهور الفئات والسلالات في واجهات العرض.', 'Display names, images, order and visibility of categories and breeds.'),
    docKey: 'catalog',
    previewPath: '/',
    fields: CATALOG_FIELDS,
    keywords: 'categories breeds catalog فئات سلالات',
  },
  {
    id: 'offerings',
    label: bi('عرض الباقات والخدمات', 'Subscription & service presentation'),
    description: bi('أسماء الباقات ومزاياها وتمييزها وترتيبها، وبطاقات الخدمات.', 'Plan names, features, highlight and order, plus service cards.'),
    docKey: 'offerings',
    previewPath: '/pricing',
    fields: OFFERINGS_FIELDS,
    keywords: 'pricing plans packages services باقات خدمات',
  },
  {
    id: 'showcases',
    label: bi('عروض توضيحية', 'Illustrative showcases'),
    description: bi('نماذج توضيحية لصفحة المربين والسوق (قابلة للإخفاء والتعديل).', 'Editable illustrative samples for breeders and marketplace sections.'),
    docKey: 'showcases',
    previewPath: '/breeders',
    fields: SHOWCASE_FIELDS,
    keywords: 'showcase illustrative sample breeders deal story نموذج توضيحي مربين',
  },
  {
    id: 'help-center',
    label: bi('مركز المساعدة وأدلة الاستخدام', 'Help Center & user guides'),
    description: bi(
      'فئات المقالات، الأسئلة الشائعة، ونصوص الإرشاد التفاعلي — المسودات مخفية عن العامة والبحث والذكاء الاصطناعي.',
      'Article categories, FAQ, and onboarding copy — drafts stay hidden from the public site, search, and AI.'
    ),
    docKey: 'helpCenter',
    previewPath: '/help',
    fields: HELP_CENTER_FIELDS,
    keywords: 'help center faq articles guides onboarding مساعدة مقالات أسئلة',
  },
  {
    id: 'footer',
    label: bi('إدارة التذييل', 'Footer management'),
    description: bi('وصف التذييل ومجموعات الروابط والروابط القانونية.', 'Footer description, link groups and legal links.'),
    docKey: 'footer',
    previewPath: '/',
    fields: FOOTER_FIELDS,
    keywords: 'footer links copyright تذييل روابط',
  },
  {
    id: 'contact',
    label: bi('معلومات التواصل', 'Contact information'),
    description: bi('الهاتف وواتساب والبريد وأوقات الدعم والعنوان وحسابات التواصل.', 'Phone, WhatsApp, email, support hours, address and social accounts.'),
    docKey: 'contact',
    previewPath: '/contact',
    fields: CONTACT_FIELDS,
    keywords: 'phone whatsapp email social هاتف واتساب بريد',
  },
  {
    id: 'translations',
    label: bi('اللغات والترجمة', 'Languages & translations'),
    description: bi('تعديل نصوص الواجهة العامة بالعربية والإنجليزية.', 'Edit public interface strings in Arabic and English.'),
    docKey: 'translations',
    previewPath: '/',
    keywords: 'translation english arabic strings ترجمة لغة',
  },
  {
    id: 'seo',
    label: bi('تحسين محركات البحث', 'SEO settings'),
    description: bi('عناوين وأوصاف الصفحات وصور المشاركة والأرشفة.', 'Page titles, descriptions, share images and indexing.'),
    docKey: 'seo',
    previewPath: '/',
    fields: SEO_FIELDS,
    keywords: 'seo meta title description og sitemap محركات البحث',
  },
  {
    id: 'responsive',
    label: bi('العرض على الجوال واللوحي', 'Mobile & tablet presentation'),
    description: bi('خيارات آمنة لارتفاع البانر والشبكات والنصوص على الأجهزة الصغيرة.', 'Safe options for banner height, grids and text on small screens.'),
    docKey: 'responsive',
    previewPath: '/',
    fields: RESPONSIVE_FIELDS,
    keywords: 'mobile tablet responsive جوال لوحي',
  },
  {
    id: 'schedules',
    label: bi('المسودات والنشر المجدول', 'Drafts & scheduled publications'),
    description: bi('كل المسودات غير المنشورة وعمليات النشر المجدولة.', 'All unpublished drafts and scheduled publications.'),
    keywords: 'drafts schedule مسودات جدولة',
  },
  {
    id: 'history',
    label: bi('سجل الإصدارات والاستعادة', 'Revision history & restoration'),
    description: bi('كل الإصدارات المنشورة مع المقارنة والاستعادة وسجل التدقيق.', 'All published revisions with compare, restore and the audit log.'),
    keywords: 'history revisions restore audit سجل استعادة',
  },
];

/** Searchable index of field labels per subpage (built once from the schemas). */
export function buildSettingsSearchIndex(): Array<{ subpage: CmsSubpageId; label: AdminLabel }> {
  const out: Array<{ subpage: CmsSubpageId; label: AdminLabel }> = [];
  const walk = (subpage: CmsSubpageId, fields: FieldSpec[]) => {
    for (const f of fields) {
      if ('label' in f && f.label) out.push({ subpage, label: f.label });
      if (f.kind === 'group' || f.kind === 'when') walk(subpage, f.fields);
      if (f.kind === 'list') walk(subpage, f.item);
      if (f.kind === 'record') walk(subpage, typeof f.item === 'function' ? f.item('listings') : f.item);
    }
  };
  for (const page of CMS_SUBPAGES) {
    out.push({ subpage: page.id, label: page.label });
    if (page.fields) walk(page.id, page.fields);
  }
  for (const section of PAGES_SECTIONS) {
    out.push({ subpage: 'pages', label: section.label });
    walk('pages', pagesSectionFields(section.id));
  }
  for (const group of PAGE_COPY_GROUPS) {
    for (const entry of group.entries) out.push({ subpage: 'pages', label: { ar: `${group.label.ar}: ${entry.label.ar}`, en: `${group.label.en}: ${entry.label.en}` } });
  }
  return out;
}
