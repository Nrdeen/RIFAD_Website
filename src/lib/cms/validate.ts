import { isValidImageRef, mediaIdFromRef } from './assets';
import { contrastRatio, HEX_RE } from './color';
import {
  APPROVED_BRAND_COLORS,
  createDefaultDoc,
  defaultCatalogItem,
  defaultInnerBannerPage,
  defaultSeoPage,
  emptyTemplateContent,
  HOME_SECTION_LAYOUTS,
  HOME_SECTION_LIMITS,
  HOME_SECTION_TEXT_SLOTS,
  makeBuiltinSection,
} from './defaults';
import { CMS_PUBLIC_PAGE_KEYS, validateLinkTarget, type LinkPolicy } from './links';
import { sanitizeBilingualBlocks, type RichTextIssue } from './richtext';
import { supplementEmptyHelpCategoryArticles } from './help-center';
import { isPublicTranslationKey } from './translation-keys';
import { isPageCopyKey } from './page-copy';
import {
  BOTTOM_NAV_KEYS,
  HEADER_NAV_KEYS,
  HOME_BUILTIN_SECTIONS,
  INNER_BANNER_PAGE_KEYS,
  MEGA_MENU_KEYS,
  PLAN_KEYS,
  SEO_PAGE_KEYS,
  type AnnouncementsDoc,
  type Bilingual,
  type BilingualList,
  type BrandingDoc,
  type CatalogDoc,
  type CatalogItemPresentation,
  type CmsAnnouncement,
  type CmsCta,
  type CmsDocKey,
  type CmsDocMap,
  type CmsHeroSlide,
  type CmsHomeSection,
  type CmsValidationIssue,
  type ContactDoc,
  type DeviceVisibility,
  type FocalPoint,
  type FooterDoc,
  type FooterGroup,
  type FooterLink,
  type HomeHeroDoc,
  type HomeSectionsDoc,
  type HomeTemplateContent,
  type InnerBannerPage,
  type InnerBannersDoc,
  type LegalMeta,
  type MegaMenuCms,
  type NavigationDoc,
  type OfferingsDoc,
  SHOWCASE_SLOTS,
  type ShowcaseItem,
  type ShowcasesDoc,
  type HelpCenterDoc,
  type HelpArticle,
  type HelpCategory,
  type HelpFaqItem,
  HELP_ONBOARDING_TOUR_IDS,
  HELP_PUBLISH_STATUSES,
  type HelpPublishStatus,
  type PagesDoc,
  type PolicyPageCms,
  type PolicySection,
  type ResponsiveDoc,
  type ResponsiveImageSet,
  type SeoDoc,
  type ServicePresentation,
  type TranslationsDoc,
} from './types';

export const CMS_PLACEHOLDERS = [
  'commission_rate',
  'promo_days',
  'promo_sales',
  'boost_week_price',
  'phone',
  'whatsapp',
  'email',
  'site_name',
] as const;

const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const CONTROL_NO_NEWLINE_RE = /[\u0000-\u001f\u007f]/g;
const HTML_TAG_RE = /<\/?[a-z!][^>]*>/gi;
const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z_]+)\s*\}\}/g;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const IMAGE_POSITION_RE = /^(\d{1,3})% (\d{1,3})%$/;

type Raw = Record<string, unknown>;

class Ctx {
  readonly issues: CmsValidationIssue[] = [];
  readonly media = new Set<string>();

  error(path: string, message: string) {
    this.issues.push({ path, message, severity: 'error' });
  }

  warn(path: string, message: string) {
    this.issues.push({ path, message, severity: 'warning' });
  }

  richIssues(list: RichTextIssue[]) {
    for (const issue of list) this.error(issue.path, issue.message);
  }
}

const obj = (raw: unknown): Raw => (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Raw) : {});
const arr = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : []);

interface TextOpts {
  multiline?: boolean;
  placeholders?: boolean;
  allowEmpty?: boolean;
}

function text(ctx: Ctx, raw: unknown, def: string, max: number, path: string, opts: TextOpts = {}): string {
  if (raw === undefined || raw === null) return def;
  if (typeof raw !== 'string') {
    ctx.error(path, 'قيمة نصية غير صالحة');
    return def;
  }
  let value = raw.replace(opts.multiline ? CONTROL_RE : CONTROL_NO_NEWLINE_RE, '');
  if (HTML_TAG_RE.test(value)) {
    HTML_TAG_RE.lastIndex = 0;
    value = value.replace(HTML_TAG_RE, '');
    ctx.warn(path, 'تمت إزالة وسوم HTML؛ يُقبل النص العادي فقط');
  }
  HTML_TAG_RE.lastIndex = 0;
  value = value.trim();
  if (!value && opts.allowEmpty) return '';
  if (value.length > max) {
    ctx.error(path, `النص أطول من الحد المسموح (${max} حرفاً)`);
    value = value.slice(0, max);
  }
  for (const match of value.matchAll(PLACEHOLDER_RE)) {
    const name = match[1];
    if (!opts.placeholders || !(CMS_PLACEHOLDERS as readonly string[]).includes(name)) {
      ctx.error(path, `المتغير {{${name}}} غير مدعوم في هذا الحقل`);
    }
  }
  return value;
}

function biText(ctx: Ctx, raw: unknown, def: Bilingual, max: number, path: string, opts: TextOpts = {}): Bilingual {
  if (raw === undefined || raw === null) return { ...def };
  const o = obj(raw);
  return {
    ar: text(ctx, o.ar, def.ar, max, `${path}.ar`, opts),
    en: text(ctx, o.en, def.en, max, `${path}.en`, opts),
  };
}

function textList(ctx: Ctx, raw: unknown, def: string[], maxItems: number, max: number, path: string, opts: TextOpts = {}): string[] {
  if (raw === undefined || raw === null) return [...def];
  if (!Array.isArray(raw)) {
    ctx.error(path, 'قائمة غير صالحة');
    return [...def];
  }
  if (raw.length > maxItems) ctx.error(path, `الحد الأقصى ${maxItems} عناصر`);
  return raw
    .slice(0, maxItems)
    .map((v, i) => text(ctx, v, '', max, `${path}[${i}]`, opts))
    .filter(Boolean);
}

function biList(ctx: Ctx, raw: unknown, def: BilingualList, maxItems: number, max: number, path: string, opts: TextOpts = {}): BilingualList {
  if (raw === undefined || raw === null) return { ar: [...def.ar], en: [...def.en] };
  const o = obj(raw);
  return {
    ar: textList(ctx, o.ar, def.ar, maxItems, max, `${path}.ar`, opts),
    en: textList(ctx, o.en, def.en, maxItems, max, `${path}.en`, opts),
  };
}

const bool = (raw: unknown, def: boolean): boolean => (typeof raw === 'boolean' ? raw : def);

function num(ctx: Ctx, raw: unknown, def: number, min: number, max: number, path: string): number {
  if (raw === undefined || raw === null || raw === '') return def;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    ctx.error(path, 'قيمة رقمية غير صالحة');
    return def;
  }
  if (n < min || n > max) ctx.error(path, `القيمة يجب أن تكون بين ${min} و ${max}`);
  return Math.round(Math.min(max, Math.max(min, n)));
}

function oneOf<T extends string>(ctx: Ctx, raw: unknown, allowed: readonly T[], def: T, path: string): T {
  if (raw === undefined || raw === null || raw === '') return def;
  if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) return raw as T;
  ctx.error(path, 'اختيار غير مسموح');
  return def;
}

function hex(ctx: Ctx, raw: unknown, def: string, path: string, allowEmpty = true): string {
  if (raw === undefined || raw === null) return def;
  if (typeof raw !== 'string') {
    ctx.error(path, 'لون غير صالح');
    return def;
  }
  const v = raw.trim();
  if (!v && allowEmpty) return '';
  if (!HEX_RE.test(v)) {
    ctx.error(path, 'يجب أن يكون اللون بصيغة #RRGGBB');
    return def;
  }
  return v.toUpperCase();
}

function image(ctx: Ctx, raw: unknown, def: string, path: string): string {
  if (raw === undefined || raw === null) {
    const id = mediaIdFromRef(def);
    if (id) ctx.media.add(id);
    return def;
  }
  if (typeof raw !== 'string' || !isValidImageRef(raw.trim())) {
    ctx.error(path, 'يجب اختيار صورة معتمدة من مكتبة الوسائط أو صور الموقع الأصلية');
    return def;
  }
  const v = raw.trim();
  const id = mediaIdFromRef(v);
  if (id) ctx.media.add(id);
  return v;
}

function link(ctx: Ctx, raw: unknown, def: string, path: string, policy: LinkPolicy): string {
  if (raw === undefined || raw === null) return def;
  const res = validateLinkTarget(raw, policy);
  if (!res.ok) {
    ctx.error(path, res.error);
    return def;
  }
  return res.value;
}

function isoDate(ctx: Ctx, raw: unknown, def: string | null, path: string): string | null {
  if (raw === undefined) return def;
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') {
    ctx.error(path, 'تاريخ غير صالح');
    return def;
  }
  const t = Date.parse(raw);
  if (!Number.isFinite(t)) {
    ctx.error(path, 'تاريخ غير صالح');
    return def;
  }
  return new Date(t).toISOString();
}

function ymd(ctx: Ctx, raw: unknown, def: string, path: string): string {
  if (raw === undefined || raw === null) return def;
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) || !Number.isFinite(Date.parse(raw.trim()))) {
    ctx.error(path, 'تاريخ السريان يجب أن يكون بصيغة YYYY-MM-DD');
    return def;
  }
  return raw.trim();
}

function window2(ctx: Ctx, start: string | null, end: string | null, path: string) {
  if (start && end && Date.parse(start) >= Date.parse(end)) {
    ctx.error(`${path}.endAt`, 'تاريخ الانتهاء يجب أن يكون بعد تاريخ البدء');
  }
}

function safeId(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && SAFE_ID_RE.test(raw) ? raw : fallback;
}

function uniqueIds<T extends { id: string }>(ctx: Ctx, items: T[], path: string, prefix: string): T[] {
  const seen = new Set<string>();
  return items.map((it, i) => {
    let id = it.id;
    if (seen.has(id)) {
      ctx.warn(`${path}[${i}].id`, 'تم تعديل معرف مكرر');
      id = `${prefix}_${i}_${Math.random().toString(36).slice(2, 8)}`;
    }
    seen.add(id);
    return { ...it, id };
  });
}

function focal(ctx: Ctx, raw: unknown, def: FocalPoint, path: string): FocalPoint {
  if (raw === undefined || raw === null) return { ...def };
  const o = obj(raw);
  return { x: num(ctx, o.x, def.x, 0, 100, `${path}.x`), y: num(ctx, o.y, def.y, 0, 100, `${path}.y`) };
}

function devices(raw: unknown, def: DeviceVisibility): DeviceVisibility {
  const o = obj(raw);
  return { mobile: bool(o.mobile, def.mobile), tablet: bool(o.tablet, def.tablet), desktop: bool(o.desktop, def.desktop) };
}

function imageSet(ctx: Ctx, raw: unknown, def: ResponsiveImageSet, path: string): ResponsiveImageSet {
  const o = obj(raw);
  return {
    desktop: image(ctx, o.desktop, def.desktop, `${path}.desktop`),
    tablet: image(ctx, o.tablet, def.tablet, `${path}.tablet`),
    mobile: image(ctx, o.mobile, def.mobile, `${path}.mobile`),
    desktopDark: image(ctx, o.desktopDark, def.desktopDark, `${path}.desktopDark`),
    tabletDark: image(ctx, o.tabletDark, def.tabletDark, `${path}.tabletDark`),
    mobileDark: image(ctx, o.mobileDark, def.mobileDark, `${path}.mobileDark`),
  };
}

function imagePosition(ctx: Ctx, raw: unknown, def: string, path: string): string {
  if (raw === undefined || raw === null) return def;
  if (raw === '') return '';
  const value = typeof raw === 'string' ? raw.trim() : '';
  const m = IMAGE_POSITION_RE.exec(value);
  if (!m || Number(m[1]) > 100 || Number(m[2]) > 100) {
    ctx.error(path, 'موضع الصورة يجب أن يكون بصيغة "50% 50%"');
    return def;
  }
  return value;
}

const LINK_ANY: LinkPolicy = { allowEmpty: true, allowExternal: true, allowActions: 'all' };
const LINK_PLAIN: LinkPolicy = { allowEmpty: true, allowExternal: true, allowActions: [] };
/** Header menus only route inside the site (registered public pages). */
const LINK_INTERNAL: LinkPolicy = { allowEmpty: true, allowExternal: false, allowActions: [] };

function cta(ctx: Ctx, raw: unknown, def: CmsCta, path: string, max = 60): CmsCta {
  const o = obj(raw);
  return {
    label: biText(ctx, o.label, def.label, max, `${path}.label`),
    target: link(ctx, o.target, def.target, `${path}.target`, LINK_ANY),
  };
}

/* ------------------------------------------------------------------ Documents */

function sanitizeAnnouncements(ctx: Ctx, raw: unknown): AnnouncementsDoc {
  const def = createDefaultDoc('announcements');
  const input = obj(raw);
  const rawItems = input.items === undefined ? def.items : arr(input.items);
  if (rawItems.length > 20) ctx.error('items', 'الحد الأقصى 20 إعلاناً ترويجياً');
  const blank = def.items[0];
  const items = rawItems.slice(0, 20).map((r, i): CmsAnnouncement => {
    const o = obj(r);
    const p = `items[${i}]`;
    const fallback = def.items.find((d) => d.id === o.id) || blank;
    const tone = oneOf(ctx, o.tone, ['dark-gold', 'primary', 'warm-cream', 'custom'] as const, fallback.tone, `${p}.tone`);
    const backgroundColor = hex(ctx, o.backgroundColor, fallback.backgroundColor, `${p}.backgroundColor`, false);
    const textColor = hex(ctx, o.textColor, fallback.textColor, `${p}.textColor`, false);
    if (tone === 'custom' && contrastRatio(textColor, backgroundColor) < 4.5) {
      ctx.error(`${p}.textColor`, 'تباين لون النص مع الخلفية أقل من الحد المطلوب (4.5:1)');
    }
    let pages: CmsAnnouncement['pages'] = 'all';
    if (Array.isArray(o.pages)) {
      const allowed = o.pages.filter((pg): pg is string => (CMS_PUBLIC_PAGE_KEYS as readonly string[]).includes(String(pg)));
      if (allowed.length !== o.pages.length) ctx.error(`${p}.pages`, 'تم اختيار صفحة غير متاحة للإعلانات');
      pages = allowed.length ? Array.from(new Set(allowed)) : 'all';
    }
    const startAt = isoDate(ctx, o.startAt, null, `${p}.startAt`);
    const endAt = isoDate(ctx, o.endAt, null, `${p}.endAt`);
    window2(ctx, startAt, endAt, p);
    const headline = biText(ctx, o.headline, fallback.headline, 160, `${p}.headline`, { placeholders: true });
    if (!headline.ar && !headline.en) ctx.error(`${p}.headline`, 'نص الإعلان مطلوب بلغة واحدة على الأقل');
    return {
      id: safeId(o.id, `ann_${i}`),
      status: oneOf(ctx, o.status, ['active', 'archived'] as const, 'active', `${p}.status`),
      enabled: bool(o.enabled, true),
      priority: num(ctx, o.priority, 0, 0, 1000, `${p}.priority`),
      internalName: text(ctx, o.internalName, '', 80, `${p}.internalName`),
      headline,
      description: biText(ctx, o.description, fallback.description, 400, `${p}.description`, { placeholders: true }),
      ctaLabel: biText(ctx, o.ctaLabel, fallback.ctaLabel, 50, `${p}.ctaLabel`),
      ctaTarget: link(ctx, o.ctaTarget, fallback.ctaTarget, `${p}.ctaTarget`, LINK_ANY),
      icon: oneOf(
        ctx,
        o.icon,
        ['', 'megaphone', 'tag', 'gift', 'star', 'info', 'bell', 'truck', 'percent'] as const,
        '',
        `${p}.icon`
      ),
      iconImage: image(ctx, o.iconImage, '', `${p}.iconImage`),
      tone,
      backgroundColor,
      textColor,
      dismissible: bool(o.dismissible, true),
      devices: devices(o.devices, { mobile: true, tablet: true, desktop: true }),
      pages,
      startAt,
      endAt,
    };
  });
  return { items: uniqueIds(ctx, items, 'items', 'ann') };
}

function sanitizeHomeHero(ctx: Ctx, raw: unknown): HomeHeroDoc {
  const def = createDefaultDoc('homeHero');
  const input = obj(raw);
  const c = obj(input.carousel);
  const carousel = {
    autoplay: bool(c.autoplay, def.carousel.autoplay),
    intervalMs: num(ctx, c.intervalMs, def.carousel.intervalMs, 3000, 20000, 'carousel.intervalMs'),
    transitionMs: num(ctx, c.transitionMs, def.carousel.transitionMs, 0, 2000, 'carousel.transitionMs'),
    animation: oneOf(ctx, c.animation, ['crossfade', 'gentle-zoom', 'none'] as const, def.carousel.animation, 'carousel.animation'),
    arrows: bool(c.arrows, def.carousel.arrows),
    dots: bool(c.dots, def.carousel.dots),
    pauseOnHover: bool(c.pauseOnHover, def.carousel.pauseOnHover),
    swipe: bool(c.swipe, def.carousel.swipe),
  };
  const rawSlides = input.slides === undefined ? def.slides : arr(input.slides);
  if (rawSlides.length > 8) ctx.error('slides', 'الحد الأقصى 8 شرائح');
  const blank = def.slides[1];
  const slides = rawSlides.slice(0, 8).map((r, i): CmsHeroSlide => {
    const o = obj(r);
    const p = `slides[${i}]`;
    const fb = def.slides.find((d) => d.id === o.id) || blank;
    const f = obj(o.focal);
    const startAt = isoDate(ctx, o.startAt, null, `${p}.startAt`);
    const endAt = isoDate(ctx, o.endAt, null, `${p}.endAt`);
    window2(ctx, startAt, endAt, p);
    const title = biText(ctx, o.title, fb.title, 120, `${p}.title`, { placeholders: true });
    if (!title.ar && !title.en) ctx.error(`${p}.title`, 'عنوان الشريحة مطلوب');
    const images = imageSet(ctx, o.images, fb.images, `${p}.images`);
    if (!images.desktop) ctx.error(`${p}.images.desktop`, 'صورة سطح المكتب مطلوبة لكل شريحة');
    return {
      id: safeId(o.id, `slide_${i}`),
      status: oneOf(ctx, o.status, ['active', 'archived'] as const, 'active', `${p}.status`),
      visible: bool(o.visible, true),
      internalName: text(ctx, o.internalName, '', 80, `${p}.internalName`),
      eyebrow: biText(ctx, o.eyebrow, fb.eyebrow, 120, `${p}.eyebrow`),
      title,
      description: biText(ctx, o.description, fb.description, 320, `${p}.description`, { placeholders: true }),
      images,
      balancedFrame: bool(o.balancedFrame, fb.balancedFrame),
      focal: {
        desktop: focal(ctx, f.desktop, fb.focal.desktop, `${p}.focal.desktop`),
        tablet: focal(ctx, f.tablet, fb.focal.tablet, `${p}.focal.tablet`),
        mobile: focal(ctx, f.mobile, fb.focal.mobile, `${p}.focal.mobile`),
      },
      overlayColor: hex(ctx, o.overlayColor, '#000000', `${p}.overlayColor`, false),
      overlayOpacity: num(ctx, o.overlayOpacity, 0, 0, 70, `${p}.overlayOpacity`),
      textAlign: oneOf(ctx, o.textAlign, ['start', 'center', 'end'] as const, 'start', `${p}.textAlign`),
      textColor: hex(ctx, o.textColor, '', `${p}.textColor`, true),
      showSearch: bool(o.showSearch, fb.showSearch),
      primaryCta: cta(ctx, o.primaryCta, fb.primaryCta, `${p}.primaryCta`),
      secondaryCta: cta(ctx, o.secondaryCta, fb.secondaryCta, `${p}.secondaryCta`),
      alt: biText(ctx, o.alt, fb.alt, 200, `${p}.alt`),
      startAt,
      endAt,
    };
  });
  const result = { carousel, slides: uniqueIds(ctx, slides, 'slides', 'slide') };
  if (!result.slides.some((s) => s.status === 'active' && s.visible)) {
    ctx.error('slides', 'يجب أن تبقى شريحة واحدة على الأقل مفعّلة وظاهرة');
  }
  return result;
}

function sanitizeInnerBanners(ctx: Ctx, raw: unknown): InnerBannersDoc {
  const def = createDefaultDoc('innerBanners');
  const input = obj(raw);
  const s = obj(input.shared);
  const h = obj(s.height);
  const heights = ['compact', 'standard', 'tall'] as const;
  const shared = {
    images: imageSet(ctx, s.images, def.shared.images, 'shared.images'),
    focal: focal(ctx, s.focal, def.shared.focal, 'shared.focal'),
    height: {
      mobile: oneOf(ctx, h.mobile, heights, 'standard', 'shared.height.mobile'),
      tablet: oneOf(ctx, h.tablet, heights, 'standard', 'shared.height.tablet'),
      desktop: oneOf(ctx, h.desktop, heights, 'standard', 'shared.height.desktop'),
    },
    textAlign: oneOf(ctx, s.textAlign, ['start', 'center'] as const, 'start', 'shared.textAlign'),
    titleStyle: oneOf(ctx, s.titleStyle, ['display', 'classic'] as const, 'display', 'shared.titleStyle'),
    subtitleStyle: oneOf(ctx, s.subtitleStyle, ['muted', 'ink'] as const, 'muted', 'shared.subtitleStyle'),
    overlayColor: hex(ctx, s.overlayColor, '#000000', 'shared.overlayColor', false),
    overlayOpacity: num(ctx, s.overlayOpacity, 0, 0, 60, 'shared.overlayOpacity'),
    showTitleRule: bool(s.showTitleRule, true),
    showDarkCurve: bool(s.showDarkCurve, true),
    mirrorInEnglish: bool(s.mirrorInEnglish, true),
  };
  if (!shared.images.desktop) ctx.error('shared.images.desktop', 'صورة الخلفية المشتركة (فاتح) مطلوبة');
  const rawPages = obj(input.pages);
  const pages = {} as InnerBannersDoc['pages'];
  for (const key of INNER_BANNER_PAGE_KEYS) {
    const o = obj(rawPages[key]);
    const d = defaultInnerBannerPage(key);
    const p = `pages.${key}`;
    const page: InnerBannerPage = {
      textMode: oneOf(ctx, o.textMode, ['inherit', 'custom'] as const, 'inherit', `${p}.textMode`),
      eyebrow: biText(ctx, o.eyebrow, d.eyebrow, 140, `${p}.eyebrow`, { placeholders: true }),
      title: biText(ctx, o.title, d.title, 140, `${p}.title`, { placeholders: true }),
      description: biText(ctx, o.description, d.description, 360, `${p}.description`, { placeholders: true }),
      imageMode: oneOf(ctx, o.imageMode, ['shared', 'custom'] as const, 'shared', `${p}.imageMode`),
      images: imageSet(ctx, o.images, d.images, `${p}.images`),
      focal: focal(ctx, o.focal, d.focal, `${p}.focal`),
      heightOverride: oneOf(ctx, o.heightOverride, ['', ...heights] as const, '', `${p}.heightOverride`),
      textAlignOverride: oneOf(ctx, o.textAlignOverride, ['', 'start', 'center'] as const, '', `${p}.textAlignOverride`),
    };
    if (page.textMode === 'custom' && !page.title.ar && !page.title.en) {
      ctx.error(`${p}.title`, 'العنوان مطلوب عند تخصيص نص البانر');
    }
    if (page.imageMode === 'custom' && !page.images.desktop) {
      ctx.error(`${p}.images.desktop`, 'اختر صورة للبانر المخصص أو أعده لوراثة الخلفية المشتركة');
    }
    pages[key] = page;
  }
  return { shared, pages };
}

function sanitizeTemplateContent(ctx: Ctx, raw: unknown, path: string): HomeTemplateContent {
  const o = obj(raw);
  const d = emptyTemplateContent();
  const cards = arr(o.cards)
    .slice(0, 4)
    .map((r, i) => {
      const c = obj(r);
      return {
        id: safeId(c.id, `card_${i}`),
        icon: oneOf(
          ctx,
          c.icon,
          ['shield', 'truck', 'star', 'chat', 'scale', 'calendar', 'badge', 'map'] as const,
          'star',
          `${path}.cards[${i}].icon`
        ),
        title: biText(ctx, c.title, { ar: '', en: '' }, 80, `${path}.cards[${i}].title`),
        text: biText(ctx, c.text, { ar: '', en: '' }, 240, `${path}.cards[${i}].text`, { placeholders: true }),
      };
    });
  return {
    image: image(ctx, o.image, d.image, `${path}.image`),
    body: biText(ctx, o.body, d.body, 600, `${path}.body`, { placeholders: true, multiline: true }),
    cta: cta(ctx, o.cta, d.cta, `${path}.cta`),
    tone: oneOf(ctx, o.tone, ['cream', 'dark', 'gold'] as const, 'cream', `${path}.tone`),
    cards,
  };
}

function idList(ctx: Ctx, raw: unknown, path: string, max = 24): string[] {
  const out = arr(raw)
    .filter((v): v is string => typeof v === 'string' && SAFE_ID_RE.test(v))
    .slice(0, max);
  if (Array.isArray(raw) && out.length !== raw.length) ctx.error(path, 'معرفات غير صالحة أو تتجاوز الحد');
  return Array.from(new Set(out));
}

function sanitizeHomeSections(ctx: Ctx, raw: unknown): HomeSectionsDoc {
  const def = createDefaultDoc('homeSections');
  const input = obj(raw);
  const rawSections = input.sections === undefined ? def.sections : arr(input.sections);
  const seenBuiltin = new Set<string>();
  const out: CmsHomeSection[] = [];
  let templates = 0;
  rawSections.slice(0, 40).forEach((r, i) => {
    const o = obj(r);
    const p = `sections[${i}]`;
    const kind = o.kind === 'template' ? 'template' : 'builtin';
    if (kind === 'builtin') {
      const builtin = String(o.builtin || o.id || '');
      if (!(HOME_BUILTIN_SECTIONS as readonly string[]).includes(builtin)) {
        ctx.error(`${p}.builtin`, 'قسم غير معروف');
        return;
      }
      if (seenBuiltin.has(builtin)) return;
      seenBuiltin.add(builtin);
      const b = builtin as CmsHomeSection['builtin'] & string;
      const d = makeBuiltinSection(b as never);
      const limits = HOME_SECTION_LIMITS[b as keyof typeof HOME_SECTION_LIMITS];
      const layouts = HOME_SECTION_LAYOUTS[b as keyof typeof HOME_SECTION_LAYOUTS]?.map((l) => l.id) || ['default'];
      const startAt = isoDate(ctx, o.startAt, null, `${p}.startAt`);
      const endAt = isoDate(ctx, o.endAt, null, `${p}.endAt`);
      window2(ctx, startAt, endAt, p);
      const slots = HOME_SECTION_TEXT_SLOTS[b as keyof typeof HOME_SECTION_TEXT_SLOTS] || [];
      const rawTexts = obj(o.texts);
      const texts: Record<string, Bilingual> = {};
      for (const slot of slots) {
        const v = biText(ctx, rawTexts[slot.key], { ar: '', en: '' }, 240, `${p}.texts.${slot.key}`, { placeholders: true });
        if (v.ar || v.en) texts[slot.key] = v;
      }
      out.push({
        ...d,
        internalName: text(ctx, o.internalName, d.internalName, 80, `${p}.internalName`),
        visible: bool(o.visible, d.visible),
        devices: devices(o.devices, d.devices),
        eyebrow: biText(ctx, o.eyebrow, d.eyebrow, 120, `${p}.eyebrow`),
        title: biText(ctx, o.title, d.title, 160, `${p}.title`, { placeholders: true }),
        subtitle: biText(ctx, o.subtitle, d.subtitle, 320, `${p}.subtitle`, { placeholders: true }),
        texts,
        limit: limits ? num(ctx, o.limit, limits.def, limits.min, limits.max, `${p}.limit`) : 0,
        layout: oneOf(ctx, o.layout, layouts as readonly string[], 'default', `${p}.layout`),
        featuredCategoryIds: idList(ctx, o.featuredCategoryIds, `${p}.featuredCategoryIds`),
        featuredBreedIds: idList(ctx, o.featuredBreedIds, `${p}.featuredBreedIds`),
        featuredListingIds: idList(ctx, o.featuredListingIds, `${p}.featuredListingIds`),
        featuredBreederIds: idList(ctx, o.featuredBreederIds, `${p}.featuredBreederIds`),
        startAt,
        endAt,
      });
      return;
    }
    templates++;
    if (templates > 8) {
      ctx.error(p, 'الحد الأقصى 8 أقسام مخصصة');
      return;
    }
    const template = oneOf(ctx, o.template, ['promo-banner', 'info-cards', 'cta-band'] as const, 'promo-banner', `${p}.template`);
    const startAt = isoDate(ctx, o.startAt, null, `${p}.startAt`);
    const endAt = isoDate(ctx, o.endAt, null, `${p}.endAt`);
    window2(ctx, startAt, endAt, p);
    const title = biText(ctx, o.title, { ar: '', en: '' }, 160, `${p}.title`, { placeholders: true });
    if (!title.ar && !title.en) ctx.error(`${p}.title`, 'عنوان القسم المخصص مطلوب');
    out.push({
      id: safeId(o.id, `tpl_${i}`),
      kind: 'template',
      builtin: '',
      template,
      internalName: text(ctx, o.internalName, '', 80, `${p}.internalName`),
      visible: bool(o.visible, true),
      devices: devices(o.devices, { mobile: true, tablet: true, desktop: true }),
      eyebrow: biText(ctx, o.eyebrow, { ar: '', en: '' }, 120, `${p}.eyebrow`),
      title,
      subtitle: biText(ctx, o.subtitle, { ar: '', en: '' }, 320, `${p}.subtitle`, { placeholders: true }),
      texts: {},
      limit: 0,
      layout: 'default',
      featuredCategoryIds: [],
      featuredBreedIds: [],
      featuredListingIds: [],
      featuredBreederIds: [],
      content: sanitizeTemplateContent(ctx, o.content, `${p}.content`),
      startAt,
      endAt,
    });
  });
  for (const builtin of HOME_BUILTIN_SECTIONS) {
    if (!seenBuiltin.has(builtin)) {
      const fallback = def.sections.find((s) => s.builtin === builtin);
      out.push({ ...(fallback || makeBuiltinSection(builtin, false)), visible: input.sections === undefined ? fallback?.visible ?? false : false });
    }
  }
  return { sections: uniqueIds(ctx, out, 'sections', 'sec') };
}

function sanitizeMegaMenu(ctx: Ctx, raw: unknown, def: MegaMenuCms, path: string): MegaMenuCms {
  const o = obj(raw);
  const f = obj(o.feature);
  const rawTabs = o.tabs === undefined ? def.tabs : arr(o.tabs);
  if (rawTabs.length > 6) ctx.error(`${path}.tabs`, 'الحد الأقصى 6 مجموعات في القائمة');
  const tabs = rawTabs.slice(0, 6).map((r, i) => {
    const t = obj(r);
    const p = `${path}.tabs[${i}]`;
    const dt = def.tabs.find((d) => d.id === t.id) || {
      id: '',
      name: { ar: '', en: '' },
      caption: { ar: '', en: '' },
      visible: true,
      image: '',
      imagePosition: '',
      target: '',
      items: [],
    };
    const rawItems = t.items === undefined ? dt.items : arr(t.items);
    if (rawItems.length > 8) ctx.error(`${p}.items`, 'الحد الأقصى 8 روابط لكل مجموعة');
    const name = biText(ctx, t.name, dt.name, 60, `${p}.name`);
    if (!name.ar && !name.en) ctx.error(`${p}.name`, 'اسم المجموعة مطلوب');
    return {
      id: safeId(t.id, `tab_${i}`),
      name,
      caption: biText(ctx, t.caption, dt.caption, 160, `${p}.caption`),
      visible: bool(t.visible, dt.visible),
      image: image(ctx, t.image, dt.image, `${p}.image`),
      imagePosition: imagePosition(ctx, t.imagePosition, dt.imagePosition, `${p}.imagePosition`),
      target: link(ctx, t.target, dt.target, `${p}.target`, LINK_INTERNAL),
      items: uniqueIds(
        ctx,
        rawItems.slice(0, 8).map((ri, j) => {
          const it = obj(ri);
          const label = biText(ctx, it.label, { ar: '', en: '' }, 70, `${p}.items[${j}].label`);
          if (!label.ar && !label.en) ctx.error(`${p}.items[${j}].label`, 'نص الرابط مطلوب');
          const target = link(ctx, it.target, '', `${p}.items[${j}].target`, { ...LINK_INTERNAL, allowEmpty: false });
          return { id: safeId(it.id, `item_${j}`), label, target, visible: bool(it.visible, true) };
        }),
        `${p}.items`,
        'item'
      ),
    };
  });
  if (!tabs.some((t) => t.visible)) ctx.error(`${path}.tabs`, 'يجب أن تبقى مجموعة واحدة على الأقل ظاهرة في القائمة');
  return {
    showCategoryTabs: bool(o.showCategoryTabs, def.showCategoryTabs),
    feature: {
      visible: bool(f.visible, def.feature.visible),
      eyebrow: biText(ctx, f.eyebrow, def.feature.eyebrow, 60, `${path}.feature.eyebrow`),
      title: biText(ctx, f.title, def.feature.title, 80, `${path}.feature.title`),
      text: biText(ctx, f.text, def.feature.text, 160, `${path}.feature.text`),
      cta: biText(ctx, f.cta, def.feature.cta, 40, `${path}.feature.cta`),
      target: link(ctx, f.target, def.feature.target, `${path}.feature.target`, LINK_INTERNAL),
      image: image(ctx, f.image, def.feature.image, `${path}.feature.image`),
      imagePosition: imagePosition(ctx, f.imagePosition, def.feature.imagePosition, `${path}.feature.imagePosition`),
    },
    tabs: uniqueIds(ctx, tabs, `${path}.tabs`, 'tab'),
  };
}

function sanitizeNavigation(ctx: Ctx, raw: unknown): NavigationDoc {
  const def = createDefaultDoc('navigation');
  const input = obj(raw);
  const header: NavigationDoc['header'] = [];
  const seen = new Set<string>();
  for (const [i, r] of arr(input.header === undefined ? def.header : input.header).entries()) {
    const o = obj(r);
    const key = String(o.key || '');
    if (!(HEADER_NAV_KEYS as readonly string[]).includes(key) || seen.has(key)) continue;
    seen.add(key);
    const d = def.header.find((h) => h.key === key)!;
    let visible = bool(o.visible, true);
    if (key === 'home' && !visible) {
      ctx.error(`header[${i}].visible`, 'رابط الرئيسية عنصر أساسي ولا يمكن إخفاؤه');
      visible = true;
    }
    const label = biText(ctx, o.label, d.label, 30, `header[${i}].label`);
    if (!label.ar || !label.en) ctx.error(`header[${i}].label`, 'نص القائمة مطلوب بالعربية والإنجليزية');
    header.push({ key: key as NavigationDoc['header'][number]['key'], label, visible });
  }
  for (const d of def.header) if (!seen.has(d.key)) header.push({ ...d });

  const rawMega = obj(input.megaMenus);
  const megaMenus = {} as NavigationDoc['megaMenus'];
  for (const key of MEGA_MENU_KEYS) {
    megaMenus[key] = sanitizeMegaMenu(ctx, rawMega[key] ?? def.megaMenus[key], def.megaMenus[key], `megaMenus.${key}`);
  }

  const bottomNav: NavigationDoc['bottomNav'] = [];
  const seenBottom = new Set<string>();
  for (const [i, r] of arr(input.bottomNav === undefined ? def.bottomNav : input.bottomNav).entries()) {
    const o = obj(r);
    const key = String(o.key || '');
    if (!(BOTTOM_NAV_KEYS as readonly string[]).includes(key) || seenBottom.has(key)) continue;
    seenBottom.add(key);
    const d = def.bottomNav.find((b) => b.key === key)!;
    let visible = bool(o.visible, true);
    if ((key === 'home' || key === 'account') && !visible) {
      ctx.error(`bottomNav[${i}].visible`, 'عناصر الرئيسية والحساب أساسية ولا يمكن إخفاؤها');
      visible = true;
    }
    const label = biText(ctx, o.label, d.label, 16, `bottomNav[${i}].label`);
    if (!label.ar || !label.en) ctx.error(`bottomNav[${i}].label`, 'نص الشريط السفلي مطلوب باللغتين');
    bottomNav.push({ key: key as NavigationDoc['bottomNav'][number]['key'], label, visible });
  }
  for (const d of def.bottomNav) if (!seenBottom.has(d.key)) bottomNav.push({ ...d });
  if (bottomNav.filter((b) => b.visible).length < 3) ctx.error('bottomNav', 'يجب أن تبقى 3 عناصر على الأقل ظاهرة في الشريط السفلي');
  return { header, megaMenus, bottomNav };
}

function sanitizeBranding(ctx: Ctx, raw: unknown): BrandingDoc {
  const def = createDefaultDoc('branding');
  const input = obj(raw);
  const logos = obj(input.logos);
  const colorsRaw = obj(input.colors);
  const colors = {} as BrandingDoc['colors'];
  for (const key of Object.keys(def.colors) as Array<keyof BrandingDoc['colors']>) {
    colors[key] = hex(ctx, colorsRaw[key], def.colors[key], `colors.${key}`, true);
  }
  const ink = APPROVED_BRAND_COLORS.ink;
  const inkDark = APPROVED_BRAND_COLORS.inkDark;
  const checks: Array<[keyof BrandingDoc['colors'], string, string]> = [
    ['primary', '#FFFFFF', 'تباين النص الأبيض على اللون الرئيسي أقل من 4.5:1 (أزرار غير مقروءة)'],
    ['primaryDark', '#FFFFFF', 'تباين النص الأبيض على اللون الرئيسي الداكن أقل من 4.5:1'],
    ['canvas', ink, 'تباين النص على خلفية الصفحة أقل من 4.5:1'],
    ['surface', ink, 'تباين النص على خلفية البطاقات أقل من 4.5:1'],
    ['canvasDark', inkDark, 'تباين النص على الخلفية الداكنة أقل من 4.5:1'],
    ['surfaceDark', inkDark, 'تباين النص على بطاقات الوضع الداكن أقل من 4.5:1'],
    ['footer', '#FBFAF8', 'تباين نص التذييل مع خلفيته أقل من 4.5:1'],
  ];
  for (const [key, against, msg] of checks) {
    if (colors[key] && contrastRatio(colors[key], against) < 4.5) ctx.error(`colors.${key}`, msg);
  }
  if (colors.secondary && contrastRatio(colors.secondary, colors.canvas || APPROVED_BRAND_COLORS.canvas) < 4.5) {
    ctx.error('colors.secondary', 'اللون الثانوي يُستخدم للروابط والنصوص ويجب أن يحقق تبايناً 4.5:1 مع الخلفية');
  }
  for (const key of ['gold', 'cardHoverBorder', 'iconLight'] as const) {
    if (colors[key] && contrastRatio(colors[key], colors.canvas || APPROVED_BRAND_COLORS.canvas) < 3) {
      ctx.warn(`colors.${key}`, 'تباين اللون الزخرفي مع الخلفية منخفض (أقل من 3:1)');
    }
  }
  if (colors.iconDark && contrastRatio(colors.iconDark, colors.canvasDark || APPROVED_BRAND_COLORS.canvasDark) < 3) {
    ctx.warn('colors.iconDark', 'تباين لون الأيقونات في الوضع الداكن منخفض (أقل من 3:1)');
  }
  return {
    name: biText(ctx, input.name, def.name, 40, 'name'),
    tagline: biText(ctx, input.tagline, def.tagline, 80, 'tagline'),
    description: biText(ctx, input.description, def.description, 300, 'description'),
    logos: {
      primary: image(ctx, logos.primary, def.logos.primary, 'logos.primary'),
      lightBackground: image(ctx, logos.lightBackground, def.logos.lightBackground, 'logos.lightBackground'),
      darkBackground: image(ctx, logos.darkBackground, def.logos.darkBackground, 'logos.darkBackground'),
      footer: image(ctx, logos.footer, def.logos.footer, 'logos.footer'),
      symbol: image(ctx, logos.symbol, def.logos.symbol, 'logos.symbol'),
    },
    favicon: image(ctx, input.favicon, def.favicon, 'favicon'),
    appleTouchIcon: image(ctx, input.appleTouchIcon, def.appleTouchIcon, 'appleTouchIcon'),
    pwaIcon192: image(ctx, input.pwaIcon192, def.pwaIcon192, 'pwaIcon192'),
    pwaIcon512: image(ctx, input.pwaIcon512, def.pwaIcon512, 'pwaIcon512'),
    colors,
    themeColorLight: hex(ctx, input.themeColorLight, def.themeColorLight, 'themeColorLight', false),
    themeColorDark: hex(ctx, input.themeColorDark, def.themeColorDark, 'themeColorDark', false),
    typography: oneOf(ctx, input.typography, ['tajawal', 'ibm-plex', 'cairo'] as const, 'tajawal', 'typography'),
    radius: oneOf(ctx, input.radius, ['sharp', 'rounded', 'pill'] as const, 'rounded', 'radius'),
    buttonStyle: oneOf(ctx, input.buttonStyle, ['solid', 'soft', 'outline'] as const, 'solid', 'buttonStyle'),
  };
}

const PAGE_ICONS = ['shield', 'check', 'file', 'lock', 'search', 'heart', 'dashboard', 'info'] as const;
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.-]{0,19}$/;

function sanitizeLegal(ctx: Ctx, raw: unknown, def: LegalMeta, path: string): LegalMeta {
  const o = obj(raw);
  let version = def.version;
  if (o.version !== undefined) {
    if (typeof o.version === 'string' && VERSION_RE.test(o.version.trim())) version = o.version.trim();
    else ctx.error(`${path}.version`, 'رقم الإصدار يجب أن يكون مثل 1.0 أو 2025-01');
  }
  return {
    version,
    effectiveDate: ymd(ctx, o.effectiveDate, def.effectiveDate, `${path}.effectiveDate`),
    showVersion: bool(o.showVersion, def.showVersion),
    // Archived versions are maintained by the server on publish; client copies are only echoed back.
    archive: arr(o.archive)
      .slice(0, 20)
      .map((r) => {
        const a = obj(r);
        return {
          version: typeof a.version === 'string' ? a.version.slice(0, 20) : '',
          effectiveDate: typeof a.effectiveDate === 'string' ? a.effectiveDate.slice(0, 10) : '',
          archivedAt: typeof a.archivedAt === 'string' ? a.archivedAt.slice(0, 40) : '',
          eyebrow: biText(new Ctx(), a.eyebrow, { ar: '', en: '' }, 200, ''),
          sections: sanitizeSections(new Ctx(), a.sections, [], ''),
          body: sanitizeBilingualBlocks(a.body, '', []),
        };
      }),
  };
}

function sanitizeSections(ctx: Ctx, raw: unknown, def: PolicySection[], path: string): PolicySection[] {
  const list = raw === undefined ? def : arr(raw);
  if (list.length > 20) ctx.error(path, 'الحد الأقصى 20 قسماً');
  return uniqueIds(
    ctx,
    list.slice(0, 20).map((r, i) => {
      const o = obj(r);
      const d = def.find((s) => s.id === o.id);
      return {
        id: safeId(o.id, `sec_${i}`),
        icon: oneOf(ctx, o.icon, PAGE_ICONS, d?.icon || 'file', `${path}[${i}].icon`),
        title: biText(ctx, o.title, d?.title || { ar: '', en: '' }, 160, `${path}[${i}].title`, { placeholders: true }),
        points: biList(ctx, o.points, d?.points || { ar: [], en: [] }, 20, 600, `${path}[${i}].points`, { placeholders: true }),
      };
    }),
    path,
    'sec'
  );
}

function sanitizePolicy(ctx: Ctx, raw: unknown, def: PolicyPageCms, path: string): PolicyPageCms {
  const o = obj(raw);
  const issues: RichTextIssue[] = [];
  const body = o.body === undefined ? def.body : sanitizeBilingualBlocks(o.body, `${path}.body`, issues);
  ctx.richIssues(issues);
  collectBlockMedia(ctx, body);
  return {
    eyebrow: biText(ctx, o.eyebrow, def.eyebrow, 160, `${path}.eyebrow`, { placeholders: true }),
    summary: biText(ctx, o.summary, def.summary, 600, `${path}.summary`, { placeholders: true, multiline: true }),
    sections: sanitizeSections(ctx, o.sections, def.sections, `${path}.sections`),
    body,
    legal: sanitizeLegal(ctx, o.legal, def.legal, `${path}.legal`),
  };
}

function collectBlockMedia(ctx: Ctx, body: { ar: unknown[]; en: unknown[] }) {
  for (const block of [...body.ar, ...body.en] as Array<{ type?: string; image?: string }>) {
    if (block?.type === 'image' && block.image) {
      const id = mediaIdFromRef(block.image);
      if (id) ctx.media.add(id);
    }
  }
}

function blocks(ctx: Ctx, raw: unknown, def: { ar: never[] | unknown[]; en: never[] | unknown[] }, path: string) {
  if (raw === undefined) return def as PagesDoc['about']['body'];
  const issues: RichTextIssue[] = [];
  const out = sanitizeBilingualBlocks(raw, path, issues);
  ctx.richIssues(issues);
  collectBlockMedia(ctx, out);
  return out;
}

function sanitizePages(ctx: Ctx, raw: unknown): PagesDoc {
  const def = createDefaultDoc('pages');
  const input = obj(raw);
  const a = obj(input.about);
  const da = def.about;
  const ph = { placeholders: true };
  const numbered = (rawList: unknown, defList: typeof da.steps, path: string, max: number) =>
    uniqueIds(
      ctx,
      (rawList === undefined ? defList : arr(rawList)).slice(0, max).map((r, i) => {
        const o = obj(r);
        const d = defList.find((x) => x.id === o.id);
        return {
          id: safeId(o.id, `item_${i}`),
          title: biText(ctx, o.title, d?.title || { ar: '', en: '' }, 120, `${path}[${i}].title`, ph),
          body: biText(ctx, o.body, d?.body || { ar: '', en: '' }, 600, `${path}[${i}].body`, ph),
        };
      }),
      path,
      'item'
    );
  const about: PagesDoc['about'] = {
    meetTitle: biText(ctx, a.meetTitle, da.meetTitle, 120, 'about.meetTitle'),
    meetLead: biText(ctx, a.meetLead, da.meetLead, 800, 'about.meetLead', ph),
    meetBody: biText(ctx, a.meetBody, da.meetBody, 800, 'about.meetBody', ph),
    meetCta: biText(ctx, a.meetCta, da.meetCta, 50, 'about.meetCta'),
    steps: numbered(a.steps, da.steps, 'about.steps', 8),
    showcaseEyebrow: biText(ctx, a.showcaseEyebrow, da.showcaseEyebrow, 80, 'about.showcaseEyebrow'),
    showcaseTitle: biText(ctx, a.showcaseTitle, da.showcaseTitle, 120, 'about.showcaseTitle'),
    showcaseText: biText(ctx, a.showcaseText, da.showcaseText, 500, 'about.showcaseText', ph),
    showcasePhoneCaption: biText(ctx, a.showcasePhoneCaption, da.showcasePhoneCaption, 120, 'about.showcasePhoneCaption'),
    showcasePhoneCta: biText(ctx, a.showcasePhoneCta, da.showcasePhoneCta, 40, 'about.showcasePhoneCta'),
    showcasePrimaryCta: biText(ctx, a.showcasePrimaryCta, da.showcasePrimaryCta, 40, 'about.showcasePrimaryCta'),
    showcaseSecondaryCta: biText(ctx, a.showcaseSecondaryCta, da.showcaseSecondaryCta, 40, 'about.showcaseSecondaryCta'),
    highlights: uniqueIds(
      ctx,
      (a.highlights === undefined ? da.highlights : arr(a.highlights)).slice(0, 6).map((r, i) => {
        const o = obj(r);
        const d = da.highlights.find((x) => x.id === o.id);
        return {
          id: safeId(o.id, `hl_${i}`),
          icon: oneOf(ctx, o.icon, PAGE_ICONS, d?.icon || 'info', `about.highlights[${i}].icon`),
          title: biText(ctx, o.title, d?.title || { ar: '', en: '' }, 100, `about.highlights[${i}].title`),
          body: biText(ctx, o.body, d?.body || { ar: '', en: '' }, 300, `about.highlights[${i}].body`, ph),
        };
      }),
      'about.highlights',
      'hl'
    ),
    faqEyebrow: biText(ctx, a.faqEyebrow, da.faqEyebrow, 80, 'about.faqEyebrow'),
    faqTitle: biText(ctx, a.faqTitle, da.faqTitle, 120, 'about.faqTitle'),
    faqIntro: biText(ctx, a.faqIntro, da.faqIntro, 400, 'about.faqIntro'),
    faqNotFound: biText(ctx, a.faqNotFound, da.faqNotFound, 120, 'about.faqNotFound'),
    faqContactCta: biText(ctx, a.faqContactCta, da.faqContactCta, 40, 'about.faqContactCta'),
    faqs: uniqueIds(
      ctx,
      (a.faqs === undefined ? da.faqs : arr(a.faqs)).slice(0, 20).map((r, i) => {
        const o = obj(r);
        const d = da.faqs.find((x) => x.id === o.id);
        return {
          id: safeId(o.id, `faq_${i}`),
          q: biText(ctx, o.q, d?.q || { ar: '', en: '' }, 200, `about.faqs[${i}].q`),
          a: biText(ctx, o.a, d?.a || { ar: '', en: '' }, 1200, `about.faqs[${i}].a`, ph),
        };
      }),
      'about.faqs',
      'faq'
    ),
    ctaEyebrow: biText(ctx, a.ctaEyebrow, da.ctaEyebrow, 60, 'about.ctaEyebrow'),
    ctaTitle: biText(ctx, a.ctaTitle, da.ctaTitle, 120, 'about.ctaTitle'),
    ctaPrimary: biText(ctx, a.ctaPrimary, da.ctaPrimary, 40, 'about.ctaPrimary'),
    ctaSecondary: biText(ctx, a.ctaSecondary, da.ctaSecondary, 40, 'about.ctaSecondary'),
    body: blocks(ctx, a.body, da.body, 'about.body'),
  };

  const h = obj(input.how);
  const howSteps = (rawList: unknown, defList: PagesDoc['how']['buyerSteps'], path: string) => {
    const expectedPrefix = path.includes('buyerSteps')
      ? 'buyer-'
      : path.includes('breederSteps')
        ? 'breeder-'
        : 'seller-';
    const mapped = uniqueIds(
      ctx,
      (rawList === undefined ? defList : arr(rawList)).slice(0, 8).map((r, i) => {
        const o = obj(r);
        const rawId = typeof o.id === 'string' ? o.id.trim() : '';
        const defAt = defList[i] ?? defList[0];
        const d = defList.find((x) => x.id === rawId) ?? defAt;
        const misplaced = rawId.length > 0 && !rawId.startsWith(expectedPrefix);
        const base = misplaced ? defAt : d;
        return {
          id: safeId(misplaced ? base?.id : o.id, base?.id ?? `step_${i}`),
          title: biText(ctx, misplaced ? base?.title : o.title, base?.title || { ar: '', en: '' }, 120, `${path}[${i}].title`),
          body: biText(ctx, misplaced ? base?.body : o.body, base?.body || { ar: '', en: '' }, 500, `${path}[${i}].body`, ph),
          actionLabel: biText(
            ctx,
            misplaced ? base?.actionLabel : o.actionLabel,
            base?.actionLabel || { ar: '', en: '' },
            50,
            `${path}[${i}].actionLabel`
          ),
          target: link(ctx, misplaced ? base?.target : o.target, base?.target || '', `${path}[${i}].target`, LINK_PLAIN),
        };
      }),
      path,
      'step'
    );
    return mapped.length ? mapped : defList;
  };
  const how: PagesDoc['how'] = {
    buyerSteps: howSteps(h.buyerSteps, def.how.buyerSteps, 'how.buyerSteps'),
    sellerSteps: howSteps(h.sellerSteps, def.how.sellerSteps, 'how.sellerSteps'),
    breederSteps: howSteps(h.breederSteps, def.how.breederSteps, 'how.breederSteps'),
    safetyTitle: biText(ctx, h.safetyTitle, def.how.safetyTitle, 120, 'how.safetyTitle'),
    safetyRules: biList(ctx, h.safetyRules, def.how.safetyRules, 12, 400, 'how.safetyRules'),
    body: blocks(ctx, h.body, def.how.body, 'how.body'),
  };

  const hp = obj(input.help);
  const help: PagesDoc['help'] = {
    searchPlaceholder: biText(ctx, hp.searchPlaceholder, def.help.searchPlaceholder, 120, 'help.searchPlaceholder'),
    primaryCta: biText(ctx, hp.primaryCta, def.help.primaryCta, 50, 'help.primaryCta'),
    secondaryCta: biText(ctx, hp.secondaryCta, def.help.secondaryCta, 50, 'help.secondaryCta'),
    stillNeedTitle: biText(ctx, hp.stillNeedTitle, def.help.stillNeedTitle, 120, 'help.stillNeedTitle'),
    stillNeedText: biText(ctx, hp.stillNeedText, def.help.stillNeedText, 300, 'help.stillNeedText', ph),
    stillNeedCta: biText(ctx, hp.stillNeedCta, def.help.stillNeedCta, 40, 'help.stillNeedCta'),
    body: blocks(ctx, hp.body, def.help.body, 'help.body'),
  };

  const po = obj(input.promoOffer);
  const promoOffer: PagesDoc['promoOffer'] = {
    title: biText(ctx, po.title, def.promoOffer.title, 120, 'promoOffer.title', ph),
    subtitle: biText(ctx, po.subtitle, def.promoOffer.subtitle, 160, 'promoOffer.subtitle', ph),
    description: biText(ctx, po.description, def.promoOffer.description, 500, 'promoOffer.description', ph),
    bullets: biList(ctx, po.bullets, def.promoOffer.bullets, 8, 300, 'promoOffer.bullets', ph),
    pageCta: biText(ctx, po.pageCta, def.promoOffer.pageCta, 40, 'promoOffer.pageCta'),
    closeLabel: biText(ctx, po.closeLabel, def.promoOffer.closeLabel, 30, 'promoOffer.closeLabel'),
  };

  const cq = obj(input.contactQuick);
  const dq = def.contactQuick;
  const contactQuick: PagesDoc['contactQuick'] = {
    visible: bool(cq.visible, dq.visible),
    eyebrow: biText(ctx, cq.eyebrow, dq.eyebrow, 80, 'contactQuick.eyebrow'),
    title: biText(ctx, cq.title, dq.title, 160, 'contactQuick.title'),
    description: biText(ctx, cq.description, dq.description, 300, 'contactQuick.description', ph),
    primaryCta: biText(ctx, cq.primaryCta, dq.primaryCta, 40, 'contactQuick.primaryCta'),
    secondaryCta: biText(ctx, cq.secondaryCta, dq.secondaryCta, 40, 'contactQuick.secondaryCta'),
  };

  const cn = obj(input.commissionNotice);
  const notices = uniqueIds(
    ctx,
    arr(input.notices)
      .slice(0, 10)
      .map((r, i) => {
        const o = obj(r);
        const p = `notices[${i}]`;
        const pages = arr(o.pages).filter((pg): pg is string => (CMS_PUBLIC_PAGE_KEYS as readonly string[]).includes(String(pg)));
        if (Array.isArray(o.pages) && pages.length !== o.pages.length) ctx.error(`${p}.pages`, 'صفحة غير متاحة للتنبيهات');
        if (!pages.length) ctx.error(`${p}.pages`, 'اختر صفحة واحدة على الأقل');
        const startAt = isoDate(ctx, o.startAt, null, `${p}.startAt`);
        const endAt = isoDate(ctx, o.endAt, null, `${p}.endAt`);
        window2(ctx, startAt, endAt, p);
        return {
          id: safeId(o.id, `notice_${i}`),
          status: oneOf(ctx, o.status, ['active', 'archived'] as const, 'active', `${p}.status`),
          enabled: bool(o.enabled, true),
          pages,
          tone: oneOf(ctx, o.tone, ['info', 'warning', 'success'] as const, 'info', `${p}.tone`),
          text: biText(ctx, o.text, { ar: '', en: '' }, 300, `${p}.text`, ph),
          link: cta(ctx, o.link, { label: { ar: '', en: '' }, target: '' }, `${p}.link`),
          startAt,
          endAt,
        };
      }),
    'notices',
    'notice'
  );

  const es = obj(input.emptyStates);
  const emptyStates: PagesDoc['emptyStates'] = {
    homeListingsTitle: biText(ctx, es.homeListingsTitle, def.emptyStates.homeListingsTitle, 160, 'emptyStates.homeListingsTitle'),
    homeListingsText: biText(ctx, es.homeListingsText, def.emptyStates.homeListingsText, 300, 'emptyStates.homeListingsText'),
    homeListingsBreedTitle: biText(
      ctx,
      es.homeListingsBreedTitle,
      def.emptyStates.homeListingsBreedTitle,
      160,
      'emptyStates.homeListingsBreedTitle'
    ),
  };

  const copyRaw = obj(input.copy);
  const copy: PagesDoc['copy'] = {};
  for (const key of Object.keys(copyRaw).slice(0, 200)) {
    if (!isPageCopyKey(key)) {
      ctx.error(`copy.${key}`, 'نص غير معروف في سجل نصوص الصفحات');
      continue;
    }
    const v = biText(ctx, copyRaw[key], { ar: '', en: '' }, 600, `copy.${key}`, { placeholders: true, multiline: true });
    if (v.ar || v.en) copy[key] = v;
  }

  return {
    about,
    rules: sanitizePolicy(ctx, input.rules, def.rules, 'rules'),
    privacy: sanitizePolicy(ctx, input.privacy, def.privacy, 'privacy'),
    terms: sanitizePolicy(ctx, input.terms, def.terms, 'terms'),
    agreement: sanitizePolicy(ctx, input.agreement, def.agreement, 'agreement'),
    how,
    help,
    promoOffer,
    contactQuick,
    commissionNotice: {
      enabled: bool(cn.enabled, false),
      text: biText(ctx, cn.text, def.commissionNotice.text, 400, 'commissionNotice.text', ph),
    },
    notices,
    emptyStates,
    copy,
  };
}

export interface CatalogKnownIds {
  categories?: ReadonlySet<string>;
  breeds?: ReadonlySet<string>;
}

function sanitizeCatalogItems(
  ctx: Ctx,
  raw: unknown,
  known: ReadonlySet<string> | undefined,
  path: string
): Record<string, CatalogItemPresentation> {
  const input = obj(raw);
  const out: Record<string, CatalogItemPresentation> = {};
  const keys = Object.keys(input).slice(0, 300);
  for (const id of keys) {
    const p = `${path}.${id}`;
    if (!SAFE_ID_RE.test(id)) {
      ctx.error(p, 'معرّف غير صالح');
      continue;
    }
    if (known && !known.has(id)) {
      ctx.error(p, 'العنصر غير موجود في الكتالوج المعتمد');
      continue;
    }
    const o = obj(input[id]);
    const d = defaultCatalogItem();
    out[id] = {
      name: biText(ctx, o.name, d.name, 60, `${p}.name`),
      description: biText(ctx, o.description, d.description, 400, `${p}.description`),
      image: image(ctx, o.image, d.image, `${p}.image`),
      icon: image(ctx, o.icon, d.icon, `${p}.icon`),
      order: num(ctx, o.order, 0, 0, 999, `${p}.order`),
      visible: bool(o.visible, true),
      featured: bool(o.featured, false),
      archived: bool(o.archived, false),
      seoTitle: biText(ctx, o.seoTitle, d.seoTitle, 70, `${p}.seoTitle`),
      seoDescription: biText(ctx, o.seoDescription, d.seoDescription, 200, `${p}.seoDescription`),
    };
  }
  return out;
}

function sanitizeCatalog(ctx: Ctx, raw: unknown, known: CatalogKnownIds): CatalogDoc {
  const input = obj(raw);
  return {
    categories: sanitizeCatalogItems(ctx, input.categories, known.categories, 'categories'),
    breeds: sanitizeCatalogItems(ctx, input.breeds, known.breeds, 'breeds'),
  };
}

const SERVICE_ICONS = ['scale', 'calendar', 'calculator', 'wheat', 'truck', 'book', 'badge', 'plus'] as const;

function sanitizeOfferings(ctx: Ctx, raw: unknown): OfferingsDoc {
  const def = createDefaultDoc('offerings');
  const input = obj(raw);
  const plansRaw = obj(input.plans);
  const plans = {} as OfferingsDoc['plans'];
  for (const key of PLAN_KEYS) {
    const o = obj(plansRaw[key]);
    const d = def.plans[key];
    const p = `plans.${key}`;
    plans[key] = {
      name: biText(ctx, o.name, d.name, 50, `${p}.name`),
      description: biText(ctx, o.description, d.description, 300, `${p}.description`, { placeholders: true }),
      highlightLabel: biText(ctx, o.highlightLabel, d.highlightLabel, 30, `${p}.highlightLabel`),
      recommended: bool(o.recommended, d.recommended),
      visible: bool(o.visible, d.visible),
      order: num(ctx, o.order, d.order, 0, 99, `${p}.order`),
      coreFeatures: biList(ctx, o.coreFeatures, d.coreFeatures, 15, 160, `${p}.coreFeatures`, { placeholders: true }),
      extraFeatures: biList(ctx, o.extraFeatures, d.extraFeatures, 15, 160, `${p}.extraFeatures`, { placeholders: true }),
      ctaLabel: biText(ctx, o.ctaLabel, d.ctaLabel, 40, `${p}.ctaLabel`),
      ctaLabelGuest: biText(ctx, o.ctaLabelGuest, d.ctaLabelGuest, 40, `${p}.ctaLabelGuest`),
    };
  }
  if (!PLAN_KEYS.some((k) => plans[k].visible)) ctx.error('plans', 'يجب أن تبقى باقة واحدة على الأقل ظاهرة');
  if (PLAN_KEYS.filter((k) => plans[k].recommended).length > 1) ctx.error('plans', 'يمكن تمييز باقة واحدة فقط كموصى بها');
  const rawServices = input.services === undefined ? def.services : arr(input.services);
  if (rawServices.length > 16) ctx.error('services', 'الحد الأقصى 16 خدمة');
  const services = rawServices.slice(0, 16).map((r, i): ServicePresentation => {
    const o = obj(r);
    const p = `services[${i}]`;
    const d = def.services.find((s) => s.id === o.id);
    const title = biText(ctx, o.title, d?.title || { ar: '', en: '' }, 100, `${p}.title`);
    if (!title.ar && !title.en) ctx.error(`${p}.title`, 'عنوان الخدمة مطلوب');
    const audiences = arr(o.audiences).filter((a): a is 'buy' | 'sell' | 'breed' => a === 'buy' || a === 'sell' || a === 'breed');
    return {
      id: safeId(o.id, `srv_${i}`),
      kicker: biText(ctx, o.kicker, d?.kicker || { ar: '', en: '' }, 80, `${p}.kicker`),
      title,
      description: biText(ctx, o.description, d?.description || { ar: '', en: '' }, 320, `${p}.description`, { placeholders: true }),
      points: biList(ctx, o.points, d?.points || { ar: [], en: [] }, 6, 160, `${p}.points`),
      ctaLabel: biText(ctx, o.ctaLabel, d?.ctaLabel || { ar: '', en: '' }, 50, `${p}.ctaLabel`),
      target: link(ctx, o.target, d?.target || '', `${p}.target`, { ...LINK_PLAIN, allowEmpty: false }),
      icon: oneOf(ctx, o.icon, SERVICE_ICONS, d?.icon || 'plus', `${p}.icon`),
      audiences: o.audiences === undefined ? d?.audiences || ['buy'] : audiences.length ? Array.from(new Set(audiences)) : ['buy'],
      visible: bool(o.visible, true),
    };
  });
  return { plans, services: uniqueIds(ctx, services, 'services', 'srv') };
}

function optionalListingId(ctx: Ctx, raw: unknown, def: string, path: string): string {
  if (raw === undefined || raw === null) return def;
  const v = String(raw).trim();
  if (!v) return '';
  if (v.length > 80 || !/^lst_[a-z0-9_-]+$/i.test(v)) {
    ctx.error(path, 'معرّف إعلان غير صالح');
    return def;
  }
  return v;
}

function optionalUserId(ctx: Ctx, raw: unknown, def: string, path: string): string {
  if (raw === undefined || raw === null) return def;
  const v = String(raw).trim();
  if (!v) return '';
  if (v.length > 80 || !/^usr_[a-z0-9_-]+$/i.test(v)) {
    ctx.error(path, 'معرّف مستخدم غير صالح');
    return def;
  }
  return v;
}

function sanitizeShowcases(ctx: Ctx, raw: unknown): ShowcasesDoc {
  const def = createDefaultDoc('showcases');
  const input = obj(raw);
  const rawItems = input.items === undefined ? def.items : arr(input.items);
  if (rawItems.length > 12) ctx.error('items', 'الحد الأقصى 12 عرضاً توضيحياً');
  const items = rawItems.slice(0, 12).map((r, i): ShowcaseItem => {
    const o = obj(r);
    const d = def.items.find((x) => x.id === o.id) ?? def.items[0];
    const p = `items[${i}]`;
    const title = biText(ctx, o.title, d.title, 120, `${p}.title`);
    if (bool(o.visible, d.visible) && !bool(o.archived, d.archived) && !title.ar && !title.en) {
      ctx.error(`${p}.title`, 'عنوان العرض مطلوب عند الإظهار');
    }
    const priceRaw = o.illustrativePriceSar;
    let illustrativePriceSar: number | null = d.illustrativePriceSar;
    if (priceRaw === null || priceRaw === '') illustrativePriceSar = null;
    else if (priceRaw !== undefined) {
      illustrativePriceSar = num(ctx, priceRaw, d.illustrativePriceSar ?? 0, 0, 999_999, `${p}.illustrativePriceSar`);
    }
    return {
      id: safeId(o.id, d.id),
      slot: oneOf(ctx, o.slot, SHOWCASE_SLOTS, d.slot, `${p}.slot`),
      kind: oneOf(ctx, o.kind, ['camels', 'livestock', 'general'] as const, d.kind, `${p}.kind`),
      visible: bool(o.visible, d.visible),
      archived: bool(o.archived, d.archived),
      disclosure: biText(ctx, o.disclosure, d.disclosure, 120, `${p}.disclosure`),
      title,
      summary: biText(ctx, o.summary, d.summary, 400, `${p}.summary`, { placeholders: true }),
      body: biText(ctx, o.body, d.body, 600, `${p}.body`, { placeholders: true }),
      breedLabel: biText(ctx, o.breedLabel, d.breedLabel, 80, `${p}.breedLabel`),
      city: biText(ctx, o.city, d.city, 80, `${p}.city`),
      headCount: biText(ctx, o.headCount, d.headCount, 60, `${p}.headCount`),
      saleMode: biText(ctx, o.saleMode, d.saleMode, 80, `${p}.saleMode`),
      inspectionNote: biText(ctx, o.inspectionNote, d.inspectionNote, 120, `${p}.inspectionNote`),
      illustrativePriceSar,
      image: image(ctx, o.image, d.image, `${p}.image`),
      listingId: optionalListingId(ctx, o.listingId, d.listingId, `${p}.listingId`),
      sellerUserId: optionalUserId(ctx, o.sellerUserId, d.sellerUserId, `${p}.sellerUserId`),
      storyAttribution: biText(ctx, o.storyAttribution, d.storyAttribution, 80, `${p}.storyAttribution`),
      storyRole: biText(ctx, o.storyRole, d.storyRole, 100, `${p}.storyRole`),
      specs: biList(ctx, o.specs, d.specs, 8, 120, `${p}.specs`),
    };
  });
  const visibleBySlot = new Map<string, number>();
  for (const item of items) {
    if (!item.visible || item.archived) continue;
    visibleBySlot.set(item.slot, (visibleBySlot.get(item.slot) ?? 0) + 1);
  }
  for (const [slot, count] of visibleBySlot) {
    if (count > 1) ctx.error('items', `يمكن إظهار عرض توضيحي واحد فقط لكل موضع (${slot})`);
  }
  return { items: uniqueIds(ctx, items, 'items', 'showcase') };
}

const HELP_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function helpSlug(ctx: Ctx, raw: unknown, def: string, path: string): string {
  const v = String(raw ?? def)
    .trim()
    .toLowerCase()
    .slice(0, 80);
  if (!HELP_SLUG_RE.test(v)) {
    ctx.error(path, 'المعرّف اللطيف (slug) غير صالح');
    return def;
  }
  return v;
}

function helpStatus(ctx: Ctx, raw: unknown, def: HelpPublishStatus, path: string): HelpPublishStatus {
  return oneOf(ctx, raw, HELP_PUBLISH_STATUSES, def, path);
}

function sanitizeHelpCenter(ctx: Ctx, raw: unknown): HelpCenterDoc {
  const def = createDefaultDoc('helpCenter');
  const ph = { placeholders: true };
  const input = obj(raw);
  const homeTitle = biText(ctx, input.homeTitle, def.homeTitle, 80, 'homeTitle');
  const homeHeading = biText(ctx, input.homeHeading, def.homeHeading, 120, 'homeHeading');

  const rawCats = input.categories === undefined ? def.categories : arr(input.categories);
  if (rawCats.length > 16) ctx.error('categories', 'الحد الأقصى 16 فئة');
  const categories: HelpCategory[] = uniqueIds(
    ctx,
    rawCats.slice(0, 16).map((r, i) => {
      const o = obj(r);
      const d = def.categories.find((x) => x.id === o.id) ?? def.categories[i] ?? def.categories[0];
      const p = `categories[${i}]`;
      return {
        id: safeId(o.id, d.id),
        slug: helpSlug(ctx, o.slug, d.slug, `${p}.slug`),
        title: biText(ctx, o.title, d.title, 120, `${p}.title`),
        description: biText(ctx, o.description, d.description, 300, `${p}.description`),
        icon: oneOf(ctx, o.icon, PAGE_ICONS, d.icon, `${p}.icon`),
        order: num(ctx, o.order, d.order, 0, 99, `${p}.order`),
        visible: bool(o.visible, d.visible),
      };
    }),
    'categories',
    'hc_cat'
  );

  const rawArticles = input.articles === undefined ? def.articles : arr(input.articles);
  if (rawArticles.length > 80) ctx.error('articles', 'الحد الأقصى 80 مقالاً');
  const articles: HelpArticle[] = uniqueIds(
    ctx,
    rawArticles.slice(0, 80).map((r, i) => {
      const o = obj(r);
      const d = def.articles.find((x) => x.id === o.id) ?? def.articles[0];
      const p = `articles[${i}]`;
      const status = helpStatus(ctx, o.status, d.status, `${p}.status`);
      const scheduledAt =
        o.scheduledAt === null || o.scheduledAt === ''
          ? null
          : isoDate(ctx, o.scheduledAt, d.scheduledAt, `${p}.scheduledAt`);
      const sections = (o.sections === undefined ? d.sections : arr(o.sections))
        .slice(0, 12)
        .map((sr, si) => {
          const so = obj(sr);
          const sd =
            d.sections.find((x) => x.id === so.id) ??
            d.sections[si] ??
            ({ id: `sec_${si}`, heading: { ar: '', en: '' }, paragraphs: { ar: [], en: [] } } as const);
          const sp = `${p}.sections[${si}]`;
          return {
            id: safeId(so.id, sd.id),
            heading: biText(ctx, so.heading, sd.heading, 120, `${sp}.heading`),
            paragraphs: blocks(ctx, so.paragraphs, sd.paragraphs, sp),
          };
        });
      const steps = (o.steps === undefined ? d.steps : arr(o.steps))
        .slice(0, 12)
        .map((st, si) => {
          const sto = obj(st);
          const std =
            d.steps.find((x) => x.id === sto.id) ??
            d.steps[si] ??
            ({ id: `step_${si}`, title: { ar: '', en: '' }, body: { ar: '', en: '' } } as const);
          const stp = `${p}.steps[${si}]`;
          return {
            id: safeId(sto.id, std.id),
            title: biText(ctx, sto.title, std.title, 120, `${stp}.title`),
            body: biText(ctx, sto.body, std.body, 500, `${stp}.body`, ph),
          };
        });
      const rawRelated = o.relatedArticleIds === undefined ? d.relatedArticleIds : arr(o.relatedArticleIds);
      const relatedArticleIds = rawRelated
        .slice(0, 8)
        .map((x) => String(x).trim())
        .filter((x) => x.length > 0 && x.length <= 80);
      const featureRaw = o.featureCta;
      let featureCta = d.featureCta;
      if (featureRaw !== undefined && featureRaw !== null) {
        const fo = obj(featureRaw);
        const label = biText(ctx, fo.label, d.featureCta?.label ?? { ar: '', en: '' }, 50, `${p}.featureCta.label`);
        if (label.ar || label.en) {
          featureCta = {
            label,
            target: link(ctx, fo.target, d.featureCta?.target ?? '', `${p}.featureCta.target`, LINK_PLAIN),
          };
        } else {
          featureCta = null;
        }
      } else if (featureRaw === null) {
        featureCta = null;
      }
      const title = biText(ctx, o.title, d.title, 160, `${p}.title`, ph);
      if (status === 'published' && !title.ar && !title.en) {
        ctx.error(`${p}.title`, 'عنوان المقال مطلوب عند النشر');
      }
      return {
        id: safeId(o.id, d.id),
        slug: helpSlug(ctx, o.slug, d.slug, `${p}.slug`),
        categoryId: safeId(o.categoryId, d.categoryId),
        status,
        scheduledAt,
        title,
        description: biText(ctx, o.description, d.description, 400, `${p}.description`, ph),
        sections,
        steps,
        videoUrl: text(ctx, o.videoUrl, d.videoUrl, 500, `${p}.videoUrl`, { allowEmpty: true }),
        relatedArticleIds,
        featureCta,
        updatedAt: isoDate(ctx, o.updatedAt, d.updatedAt, `${p}.updatedAt`) ?? d.updatedAt,
      };
    }),
    'articles',
    'hc_art'
  );

  const rawFaqs = input.faqs === undefined ? def.faqs : arr(input.faqs);
  if (rawFaqs.length > 48) ctx.error('faqs', 'الحد الأقصى 48 سؤالاً');
  const faqs: HelpFaqItem[] = uniqueIds(
    ctx,
    rawFaqs.slice(0, 48).map((r, i) => {
      const o = obj(r);
      const d = def.faqs.find((x) => x.id === o.id) ?? def.faqs[i] ?? def.faqs[0];
      const p = `faqs[${i}]`;
      const status = helpStatus(ctx, o.status, d.status, `${p}.status`);
      return {
        id: safeId(o.id, d.id),
        categoryId: safeId(o.categoryId, d.categoryId),
        status,
        scheduledAt:
          o.scheduledAt === null || o.scheduledAt === ''
            ? null
            : isoDate(ctx, o.scheduledAt, d.scheduledAt, `${p}.scheduledAt`),
        question: biText(ctx, o.question, d.question, 200, `${p}.question`),
        answer: biText(ctx, o.answer, d.answer, 800, `${p}.answer`, ph),
        order: num(ctx, o.order, d.order, 0, 999, `${p}.order`),
      };
    }),
    'faqs',
    'hc_faq'
  );

  const popularRaw = input.popularArticleIds === undefined ? def.popularArticleIds : arr(input.popularArticleIds);
  const popularArticleIds = popularRaw
    .slice(0, 12)
    .map((x) => String(x).trim())
    .filter(Boolean);

  const onb = obj(input.onboarding);
  const defOnb = def.onboarding;
  const onbSteps = (onb.steps === undefined ? defOnb.steps : arr(onb.steps)).slice(0, 8).map((r, i) => {
    const o = obj(r);
    const d = defOnb.steps.find((x) => x.id === o.id) ?? defOnb.steps[i] ?? defOnb.steps[0];
    const p = `onboarding.steps[${i}]`;
    return {
      id: safeId(o.id, d.id),
      enabled: bool(o.enabled, d.enabled),
      tourId: oneOf(ctx, o.tourId, HELP_ONBOARDING_TOUR_IDS, d.tourId, `${p}.tourId`),
      title: biText(ctx, o.title, d.title, 120, `${p}.title`),
      body: biText(ctx, o.body, d.body, 400, `${p}.body`),
      targetPath: text(ctx, o.targetPath, d.targetPath, 120, `${p}.targetPath`),
    };
  });

  const articlesWithEssentials = supplementEmptyHelpCategoryArticles(articles, def.articles, categories);

  return {
    homeTitle,
    homeHeading,
    popularArticleIds,
    categories,
    articles: articlesWithEssentials,
    faqs,
    onboarding: {
      enabled: bool(onb.enabled, defOnb.enabled),
      steps: uniqueIds(ctx, onbSteps, 'onboarding.steps', 'hc_ob'),
    },
  };
}

function footerLinks(ctx: Ctx, raw: unknown, def: FooterLink[], path: string, max: number, allowEmptyTarget = false): FooterLink[] {
  const list = raw === undefined ? def : arr(raw);
  if (list.length > max) ctx.error(path, `الحد الأقصى ${max} روابط`);
  return uniqueIds(
    ctx,
    list.slice(0, max).map((r, i) => {
      const o = obj(r);
      const d = def.find((x) => x.id === o.id);
      const label = biText(ctx, o.label, d?.label || { ar: '', en: '' }, 60, `${path}[${i}].label`);
      if (!label.ar && !label.en) ctx.error(`${path}[${i}].label`, 'نص الرابط مطلوب');
      const id = safeId(o.id, `link_${i}`);
      const target = link(ctx, o.target, d?.target ?? '', `${path}[${i}].target`, {
        ...LINK_PLAIN,
        allowEmpty: allowEmptyTarget && id === 'agreement',
      });
      return { id, label, target, visible: bool(o.visible, true) };
    }),
    path,
    'link'
  );
}

function sanitizeFooter(ctx: Ctx, raw: unknown): FooterDoc {
  const def = createDefaultDoc('footer');
  const input = obj(raw);
  const rawGroups = input.groups === undefined ? def.groups : arr(input.groups);
  if (rawGroups.length > 8) ctx.error('groups', 'الحد الأقصى 8 مجموعات');
  const groups = rawGroups.slice(0, 8).map((r, i): FooterGroup => {
    const o = obj(r);
    const p = `groups[${i}]`;
    const d = def.groups.find((g) => g.id === o.id);
    const kind = oneOf(ctx, o.kind, ['links', 'breeds', 'account'] as const, d?.kind || 'links', `${p}.kind`);
    return {
      id: safeId(o.id, `group_${i}`),
      kind,
      title: biText(ctx, o.title, d?.title || { ar: '', en: '' }, 50, `${p}.title`),
      altTitle: biText(ctx, o.altTitle, d?.altTitle || { ar: '', en: '' }, 50, `${p}.altTitle`),
      visible: bool(o.visible, true),
      links: kind === 'links' ? footerLinks(ctx, o.links, d?.links || [], `${p}.links`, 12) : [],
    };
  });
  const account = groups.find((g) => g.kind === 'account');
  if (!account) {
    ctx.error('groups', 'مجموعة روابط الحساب أساسية ولا يمكن حذفها');
    groups.push({ ...def.groups.find((g) => g.kind === 'account')! });
  } else if (!account.visible) {
    ctx.error('groups', 'مجموعة روابط الحساب أساسية ولا يمكن إخفاؤها');
    account.visible = true;
  }
  const legalLinks = footerLinks(ctx, input.legalLinks, def.legalLinks, 'legalLinks', 8, true);
  for (const required of ['privacy', 'terms']) {
    const found = legalLinks.find((l) => l.id === required);
    if (!found) {
      ctx.error('legalLinks', 'روابط الخصوصية والشروط إلزامية في التذييل');
      legalLinks.push({ ...def.legalLinks.find((l) => l.id === required)! });
    } else if (!found.visible) {
      ctx.error('legalLinks', 'روابط الخصوصية والشروط إلزامية ولا يمكن إخفاؤها');
      found.visible = true;
    }
  }
  return {
    description: biText(ctx, input.description, def.description, 400, 'description'),
    copyright: biText(ctx, input.copyright, def.copyright, 160, 'copyright'),
    logoVariant: oneOf(ctx, input.logoVariant, ['auto', 'footer', 'darkBackground'] as const, 'footer', 'logoVariant'),
    showContactIcons: bool(input.showContactIcons, true),
    showSocialLinks: bool(input.showSocialLinks, true),
    showAddress: bool(input.showAddress, true),
    showPatternBackground: bool(input.showPatternBackground, true),
    groups: uniqueIds(ctx, groups, 'groups', 'group'),
    legalLinks,
  };
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const SOCIAL_HOSTS: Record<string, string[]> = {
  x: ['x.com', 'twitter.com'],
  instagram: ['instagram.com'],
  snapchat: ['snapchat.com'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
  facebook: ['facebook.com'],
  linkedin: ['linkedin.com'],
};

function sanitizeContact(ctx: Ctx, raw: unknown): ContactDoc {
  const def = createDefaultDoc('contact');
  const input = obj(raw);
  const phone = text(ctx, input.phone, def.phone, 24, 'phone');
  const phoneDigits = phone.replace(/[^\d]/g, '');
  if (!/^\+?[\d\s-]{5,24}$/.test(phone) || phoneDigits.length < 6 || phoneDigits.length > 15) {
    ctx.error('phone', 'رقم الهاتف غير صالح (أرقام فقط مع + أو مسافات)');
  }
  const whatsapp = text(ctx, input.whatsapp, def.whatsapp, 20, 'whatsapp').replace(/[^\d]/g, '');
  if (whatsapp.length < 8 || whatsapp.length > 15) ctx.error('whatsapp', 'رقم واتساب يجب أن يكون دولياً بدون + (8–15 رقماً)');
  const email = text(ctx, input.email, def.email, 120, 'email');
  if (!EMAIL_RE.test(email)) ctx.error('email', 'البريد الإلكتروني غير صالح');
  const secondaryEmail = text(ctx, input.secondaryEmail, def.secondaryEmail, 120, 'secondaryEmail');
  if (secondaryEmail && !EMAIL_RE.test(secondaryEmail)) ctx.error('secondaryEmail', 'البريد الإلكتروني الإضافي غير صالح');
  const social = arr(input.social)
    .slice(0, 8)
    .map((r, i) => {
      const o = obj(r);
      const p = `social[${i}]`;
      const platform = oneOf(
        ctx,
        o.platform,
        ['x', 'instagram', 'snapchat', 'tiktok', 'youtube', 'facebook', 'linkedin'] as const,
        'x',
        `${p}.platform`
      );
      let url = '';
      const check = validateLinkTarget(o.url, { allowEmpty: false, allowExternal: true, allowActions: [] });
      if (!check.ok || !check.value.startsWith('https://')) {
        ctx.error(`${p}.url`, 'رابط حساب التواصل يجب أن يكون https صالحاً');
      } else {
        const host = new URL(check.value).hostname.replace(/^www\./, '').toLowerCase();
        if (!SOCIAL_HOSTS[platform].some((h) => host === h || host.endsWith(`.${h}`))) {
          ctx.error(`${p}.url`, 'الرابط لا يطابق المنصة المختارة');
        } else url = check.value;
      }
      return { id: safeId(o.id, `social_${i}`), platform, url, visible: bool(o.visible, true) };
    })
    .filter((s) => s.url);
  return {
    phone,
    phoneDisplay: text(ctx, input.phoneDisplay, phone, 30, 'phoneDisplay') || phone,
    whatsapp,
    email,
    secondaryEmail,
    supportHours: biText(ctx, input.supportHours, def.supportHours, 120, 'supportHours'),
    address: biText(ctx, input.address, def.address, 200, 'address'),
    social: uniqueIds(ctx, social, 'social', 'social'),
  };
}

function sanitizeTranslations(ctx: Ctx, raw: unknown): TranslationsDoc {
  const input = obj(obj(raw).overrides);
  const overrides: TranslationsDoc['overrides'] = {};
  for (const key of Object.keys(input).slice(0, 400)) {
    if (!isPublicTranslationKey(key)) {
      ctx.error(`overrides.${key}`, 'هذا النص محمي ولا يمكن تعديله من نظام المحتوى');
      continue;
    }
    const v = biText(ctx, input[key], { ar: '', en: '' }, 400, `overrides.${key}`);
    if (v.ar || v.en) overrides[key] = v;
  }
  return { overrides };
}

function sanitizeSeo(ctx: Ctx, raw: unknown): SeoDoc {
  const def = createDefaultDoc('seo');
  const input = obj(raw);
  const g = obj(input.global);
  const global = {
    siteName: biText(ctx, g.siteName, def.global.siteName, 40, 'global.siteName'),
    titleSuffix: biText(ctx, g.titleSuffix, def.global.titleSuffix, 40, 'global.titleSuffix'),
    defaultDescription: biText(ctx, g.defaultDescription, def.global.defaultDescription, 200, 'global.defaultDescription'),
    ogImage: image(ctx, g.ogImage, def.global.ogImage, 'global.ogImage'),
    twitterCard: oneOf(ctx, g.twitterCard, ['summary_large_image', 'summary'] as const, 'summary_large_image', 'global.twitterCard'),
  };
  const rawPages = obj(input.pages);
  const pages = {} as SeoDoc['pages'];
  for (const key of SEO_PAGE_KEYS) {
    const o = obj(rawPages[key]);
    const d = defaultSeoPage();
    const p = `pages.${key}`;
    const title = biText(ctx, o.title, d.title, 70, `${p}.title`);
    const description = biText(ctx, o.description, d.description, 200, `${p}.description`);
    for (const lang of ['ar', 'en'] as const) {
      if (title[lang].length > 60) ctx.warn(`${p}.title.${lang}`, 'يُفضّل ألا يتجاوز العنوان 60 حرفاً');
      if (description[lang].length > 160) ctx.warn(`${p}.description.${lang}`, 'يُفضّل ألا يتجاوز الوصف 160 حرفاً');
    }
    let canonicalPath = '';
    if (typeof o.canonicalPath === 'string' && o.canonicalPath.trim()) {
      const check = validateLinkTarget(o.canonicalPath, { allowEmpty: false, allowExternal: false, allowActions: [] });
      if (!check.ok || check.value.includes('?') || check.value.includes('#')) {
        ctx.error(`${p}.canonicalPath`, 'الرابط الأساسي يجب أن يكون مساراً داخلياً مسجلاً بدون معاملات');
      } else canonicalPath = check.value;
    }
    pages[key] = {
      title,
      description,
      ogTitle: biText(ctx, o.ogTitle, d.ogTitle, 90, `${p}.ogTitle`),
      ogDescription: biText(ctx, o.ogDescription, d.ogDescription, 200, `${p}.ogDescription`),
      ogImage: image(ctx, o.ogImage, d.ogImage, `${p}.ogImage`),
      canonicalPath,
      index: bool(o.index, true),
    };
  }
  return { global, pages };
}

function sanitizeResponsive(ctx: Ctx, raw: unknown): ResponsiveDoc {
  const def = createDefaultDoc('responsive');
  const input = obj(raw);
  const hh = obj(input.heroImageHeight);
  const heights = ['compact', 'standard', 'tall'] as const;
  return {
    heroImageHeight: {
      mobile: oneOf(ctx, hh.mobile, heights, def.heroImageHeight.mobile, 'heroImageHeight.mobile'),
      tablet: oneOf(ctx, hh.tablet, heights, def.heroImageHeight.tablet, 'heroImageHeight.tablet'),
    },
    listingGridMobile: oneOf(ctx, input.listingGridMobile, ['single', 'double'] as const, def.listingGridMobile, 'listingGridMobile'),
    listingGridTablet: oneOf(ctx, input.listingGridTablet, ['two', 'three'] as const, def.listingGridTablet, 'listingGridTablet'),
    mobileTypography: oneOf(ctx, input.mobileTypography, ['standard', 'comfortable'] as const, def.mobileTypography, 'mobileTypography'),
    bottomNavLabels: oneOf(ctx, input.bottomNavLabels, ['show', 'hide'] as const, def.bottomNavLabels, 'bottomNavLabels'),
    compactMobileAnnouncement: bool(input.compactMobileAnnouncement, def.compactMobileAnnouncement),
  };
}

export interface SanitizeDocResult<K extends CmsDocKey> {
  value: CmsDocMap[K];
  issues: CmsValidationIssue[];
  mediaIds: string[];
  ok: boolean;
}

export interface SanitizeDocOptions {
  catalog?: CatalogKnownIds;
}

/** Strictly rebuilds a CMS document from untrusted input (known fields only; mass assignment impossible). */
export function sanitizeCmsDoc<K extends CmsDocKey>(key: K, raw: unknown, opts: SanitizeDocOptions = {}): SanitizeDocResult<K> {
  const ctx = new Ctx();
  let value: unknown;
  switch (key) {
    case 'announcements':
      value = sanitizeAnnouncements(ctx, raw);
      break;
    case 'homeHero':
      value = sanitizeHomeHero(ctx, raw);
      break;
    case 'innerBanners':
      value = sanitizeInnerBanners(ctx, raw);
      break;
    case 'homeSections':
      value = sanitizeHomeSections(ctx, raw);
      break;
    case 'navigation':
      value = sanitizeNavigation(ctx, raw);
      break;
    case 'branding':
      value = sanitizeBranding(ctx, raw);
      break;
    case 'pages':
      value = sanitizePages(ctx, raw);
      break;
    case 'catalog':
      value = sanitizeCatalog(ctx, raw, opts.catalog || {});
      break;
    case 'offerings':
      value = sanitizeOfferings(ctx, raw);
      break;
    case 'showcases':
      value = sanitizeShowcases(ctx, raw);
      break;
    case 'helpCenter':
      value = sanitizeHelpCenter(ctx, raw);
      break;
    case 'footer':
      value = sanitizeFooter(ctx, raw);
      break;
    case 'contact':
      value = sanitizeContact(ctx, raw);
      break;
    case 'translations':
      value = sanitizeTranslations(ctx, raw);
      break;
    case 'seo':
      value = sanitizeSeo(ctx, raw);
      break;
    case 'responsive':
      value = sanitizeResponsive(ctx, raw);
      break;
    default:
      ctx.error('', 'نوع مستند غير معروف');
      value = null;
  }
  return {
    value: value as CmsDocMap[K],
    issues: ctx.issues,
    mediaIds: Array.from(ctx.media),
    ok: !ctx.issues.some((i) => i.severity === 'error'),
  };
}

/* ---------------------------------------------------------- Content analysis */

const FINANCIAL_RE =
  /(عمول|إعفاء|اعفاء|مجان|خصم|ريال|﷼|استرداد|ضمان|سعر|أسعار|اشتراك|commission|exempt|free|discount|refund|guarantee|price|pricing|subscription|\bsar\b|%|\{\{\s*(commission_rate|promo_days|promo_sales|boost_week_price)\s*\}\})/i;

function collectStrings(value: unknown, out: string[], skipArchive: boolean, depth = 0) {
  if (depth > 14) return;
  if (typeof value === 'string') {
    if (value) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectStrings(v, out, skipArchive, depth + 1);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (skipArchive && k === 'archive') continue;
      collectStrings(v, out, skipArchive, depth + 1);
    }
  }
}

/** Marketing strings that make financial or promotional-eligibility claims (require financial review). */
export function financialClaimTexts(doc: unknown): string[] {
  const all: string[] = [];
  collectStrings(doc, all, true);
  return Array.from(new Set(all.filter((s) => !/^(media|asset|action):/.test(s) && FINANCIAL_RE.test(s)))).sort();
}

export function introducesNewFinancialClaims(next: unknown, current: unknown): string[] {
  const before = new Set(financialClaimTexts(current));
  return financialClaimTexts(next).filter((s) => !before.has(s));
}

export const LEGAL_SUBDOCS = ['rules', 'privacy', 'terms', 'agreement'] as const;

export function legalContentFingerprint(page: PolicyPageCms): string {
  return JSON.stringify({ e: page.eyebrow, s: page.summary, x: page.sections, b: page.body });
}

/** Legal sub-documents whose content differs between two pages docs. */
export function changedLegalPages(next: PagesDoc, current: PagesDoc): Array<(typeof LEGAL_SUBDOCS)[number]> {
  return LEGAL_SUBDOCS.filter(
    (key) =>
      legalContentFingerprint(next[key]) !== legalContentFingerprint(current[key]) ||
      next[key].legal.version !== current[key].legal.version ||
      next[key].legal.effectiveDate !== current[key].legal.effectiveDate
  );
}

/** Every `media:<id>` reference anywhere inside a document. */
export function collectMediaRefs(doc: unknown): string[] {
  const all: string[] = [];
  collectStrings(doc, all, false);
  const out = new Set<string>();
  for (const s of all) {
    const id = mediaIdFromRef(s);
    if (id) out.add(id);
  }
  return Array.from(out);
}
