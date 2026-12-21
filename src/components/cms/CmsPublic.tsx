import { Fragment, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Info,
  MapPin,
  MessageSquare,
  Scale,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { useCms, useCmsNavigate } from '../../lib/cms/context';
import { resolveLink } from '../../lib/cms/links';
import { pageCopyBuiltin } from '../../lib/cms/page-copy';
import {
  applyPlaceholders,
  deviceVisibilityClass,
  focalToPosition,
  isNoticeLive,
  isSectionLive,
  pickStrict,
} from '../../lib/cms/runtime';
import type {
  Bilingual,
  ButtonStylePreset,
  CmsHomeSection,
  HomeBuiltinSection,
  ImageRef,
  InfoCardIcon,
  RichBlock,
  RichInline,
} from '../../lib/cms/types';

/** Current-language owner override, or the built-in copy when the override is empty. */
export function useCmsOverride() {
  const { lang } = useI18n();
  const { placeholders } = useCms();
  return (value: Bilingual | undefined | null, builtin: string): string => {
    const override = pickStrict(value, lang);
    return override ? applyPlaceholders(override, placeholders) : builtin;
  };
}

/** Registered secondary page copy (`page-copy.ts`): owner override per language, else the approved text. */
export function usePageCopy() {
  const { lang } = useI18n();
  const { docs, placeholders } = useCms();
  const overrides = docs.pages.copy || {};
  const override = (key: string): string => {
    const value = pickStrict(overrides[key], lang);
    return value ? applyPlaceholders(value, placeholders) : '';
  };
  const text = (key: string): string => {
    const custom = override(key);
    if (custom) return custom;
    const builtin = pageCopyBuiltin(key);
    return lang === 'en' ? builtin.en || builtin.ar : builtin.ar;
  };
  return { text, override };
}

export function useHomeSection(builtin: HomeBuiltinSection): CmsHomeSection | undefined {
  const { docs } = useCms();
  return docs.homeSections.sections.find((s) => s.builtin === builtin);
}

export function cmsButtonClass(style: ButtonStylePreset, tone: 'light' | 'dark' = 'light'): string {
  if (style === 'outline') {
    return tone === 'dark'
      ? 'border border-[#E4D1AB]/70 text-[#FBFAF8] hover:bg-white/10'
      : 'border border-[var(--color-green)] text-[var(--color-green-ink)] hover:bg-[var(--color-cream)]';
  }
  if (style === 'soft') {
    return tone === 'dark'
      ? 'bg-[#C79A54]/25 text-[#F5D69B] hover:bg-[#C79A54]/35'
      : 'bg-[var(--color-gold-soft)] text-[var(--color-ink)] hover:bg-[var(--color-cream-hover)]';
  }
  return tone === 'dark'
    ? 'bg-[var(--color-gold)] text-[#1A140D] hover:bg-[#D4AA68]'
    : 'bg-[var(--color-green)] text-white hover:bg-[var(--color-green-hover)]';
}

export function CmsImage({
  value,
  alt,
  className,
  position,
  sizes = '(max-width: 768px) 100vw, 50vw',
  loading = 'lazy',
}: {
  value: ImageRef;
  alt: string;
  className?: string;
  position?: { x: number; y: number };
  sizes?: string;
  loading?: 'lazy' | 'eager';
}) {
  const { image } = useCms();
  const resolved = image(value);
  if (!resolved) return null;
  return (
    <img
      src={resolved.src}
      srcSet={resolved.srcSet}
      sizes={resolved.srcSet ? sizes : undefined}
      alt={alt}
      width={resolved.width}
      height={resolved.height}
      loading={loading}
      decoding="async"
      className={className}
      style={position ? { objectPosition: focalToPosition(position) } : undefined}
    />
  );
}

function InlineRuns({ runs }: { runs: RichInline[] }) {
  const navigate = useCmsNavigate();
  return (
    <>
      {runs.map((run, i) => {
        let node: ReactNode = run.t;
        if (run.b) node = <strong>{node}</strong>;
        if (run.i) node = <em>{node}</em>;
        if (run.href) {
          const link = resolveLink(run.href);
          if (link.kind === 'external') {
            node = (
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-green-ink)] underline underline-offset-4">
                {node}
              </a>
            );
          } else if (link.kind === 'internal') {
            node = (
              <a
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(link.href);
                }}
                className="font-semibold text-[var(--color-green-ink)] underline underline-offset-4"
              >
                {node}
              </a>
            );
          }
        }
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

/** Renders structured CMS rich text as React elements (no HTML injection path exists). */
export function CmsRichText({ blocks, className = '' }: { blocks: RichBlock[]; className?: string }) {
  if (!blocks.length) return null;
  return (
    <div className={`space-y-4 text-[15px] leading-8 text-[var(--color-muted)] ${className}`} data-testid="cms-rich-text">
      {blocks.map((block, i) => {
        switch (block.type) {
          case 'heading':
            return block.level === 2 ? (
              <h2 key={i} className="font-display text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">
                <InlineRuns runs={block.text} />
              </h2>
            ) : (
              <h3 key={i} className="font-display text-lg font-bold text-[var(--color-ink)]">
                <InlineRuns runs={block.text} />
              </h3>
            );
          case 'paragraph':
            return (
              <p key={i}>
                <InlineRuns runs={block.text} />
              </p>
            );
          case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag key={i} className={`space-y-2 ps-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <InlineRuns runs={item} />
                  </li>
                ))}
              </ListTag>
            );
          }
          case 'image':
            return (
              <figure key={i} className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                <CmsImage value={block.image} alt={block.alt} className="h-auto w-full object-cover" />
                {block.caption && <figcaption className="px-4 py-2 text-xs text-[var(--color-muted)]">{block.caption}</figcaption>}
              </figure>
            );
          case 'notice': {
            const tone =
              block.tone === 'warning'
                ? 'border-amber-300/70 bg-amber-50 text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-100'
                : block.tone === 'success'
                ? 'border-emerald-300/70 bg-emerald-50 text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/30 dark:text-emerald-100'
                : 'border-[var(--color-border)] bg-[var(--color-cream)] text-[var(--color-ink)]';
            return (
              <div key={i} role="note" className={`rounded-xl border px-4 py-3 text-sm leading-7 ${tone}`}>
                <InlineRuns runs={block.text} />
              </div>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}

/** Owner-managed informational notices for a page (published, enabled and within their date window). */
export function CmsPageNotices({ page, className = '' }: { page: string; className?: string }) {
  const { docs, nowMs, text } = useCms();
  const { isEn } = useI18n();
  const navigate = useCmsNavigate();
  const notices = docs.pages.notices.filter((n) => isNoticeLive(n, nowMs) && n.pages.includes(page));
  if (!notices.length) return null;
  const Arrow = isEn ? ArrowRight : ArrowLeft;
  return (
    <div className={`mx-auto w-full max-w-7xl space-y-2 px-3.5 pt-4 sm:px-6 lg:px-8 ${className}`} data-testid="cms-page-notices">
      {notices.map((n) => {
        const tone =
          n.tone === 'warning'
            ? 'border-amber-300/70 bg-amber-50 text-amber-950 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-100'
            : n.tone === 'success'
            ? 'border-emerald-300/70 bg-emerald-50 text-emerald-950 dark:border-emerald-700/40 dark:bg-emerald-950/30 dark:text-emerald-100'
            : 'border-[var(--color-border)] bg-[var(--color-cream)] text-[var(--color-ink)]';
        const Icon = n.tone === 'warning' ? AlertTriangle : n.tone === 'success' ? CheckCircle2 : Info;
        const label = text(n.link.label);
        return (
          <div key={n.id} role="note" className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-3 text-[13.5px] leading-6 ${tone}`}>
            <Icon size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{text(n.text)}</span>
            {label && n.link.target && (
              <button type="button" onClick={() => navigate(n.link.target)} className="inline-flex cursor-pointer items-center gap-1 font-bold underline-offset-4 hover:underline">
                <span>{label}</span>
                <Arrow size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

const CARD_ICONS: Record<InfoCardIcon, typeof Star> = {
  shield: ShieldCheck,
  truck: Truck,
  star: Star,
  chat: MessageSquare,
  scale: Scale,
  calendar: CalendarClock,
  badge: BadgeCheck,
  map: MapPin,
};

/** Predefined reusable homepage section templates built from approved design tokens. */
export function CmsTemplateSection({ section }: { section: CmsHomeSection }) {
  const { text, docs } = useCms();
  const { isEn, dir } = useI18n();
  const navigate = useCmsNavigate();
  const c = section.content;
  const Arrow = isEn ? ArrowRight : ArrowLeft;
  const buttonStyle = docs.branding.buttonStyle;
  const eyebrow = text(section.eyebrow);
  const title = text(section.title);
  const subtitle = text(section.subtitle);
  const body = text(c.body);
  const ctaLabel = text(c.cta.label);
  const headingId = `cms-section-${section.id}`;
  const cta =
    ctaLabel && c.cta.target ? (
      <button
        type="button"
        onClick={() => navigate(c.cta.target)}
        className={`mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold transition-colors ${cmsButtonClass(
          buttonStyle,
          section.template === 'cta-band' || c.tone === 'dark' ? 'dark' : 'light'
        )}`}
      >
        <span>{ctaLabel}</span>
        <Arrow size={16} aria-hidden="true" />
      </button>
    ) : null;

  if (section.template === 'cta-band') {
    return (
      <section aria-labelledby={headingId} dir={dir} data-testid="cms-template-section" className="bg-[var(--color-footer)] text-[#FBFAF8]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-10 sm:px-6 sm:py-14 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            {eyebrow && <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#E4D1AB]">{eyebrow}</p>}
            <h2 id={headingId} className="mt-2 font-display text-[24px] font-black leading-tight sm:text-[32px]">
              {title}
            </h2>
            {(subtitle || body) && <p className="mt-3 text-[14.5px] leading-7 text-[#FBFAF8]/80">{subtitle || body}</p>}
          </div>
          {cta}
        </div>
      </section>
    );
  }

  const surface =
    c.tone === 'dark'
      ? 'bg-[#3D2E20] text-white border-[#C79A54]/35'
      : c.tone === 'gold'
      ? 'bg-[var(--color-gold-soft)] text-[var(--color-ink)] border-[var(--color-border)]'
      : 'bg-[var(--color-cream)] text-[var(--color-ink)] border-[var(--color-border)]';
  const muted = c.tone === 'dark' ? 'text-white/80' : 'text-[var(--color-muted)]';

  if (section.template === 'info-cards') {
    return (
      <section aria-labelledby={headingId} dir={dir} data-testid="cms-template-section" className="bg-[var(--color-canvas)]">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="mb-7 text-center sm:mb-9">
            {eyebrow && <p className="text-[11px] font-extrabold tracking-[0.14em] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]">{eyebrow}</p>}
            <h2 id={headingId} className="mt-2 font-display text-[24px] font-black leading-tight text-[var(--color-ink)] sm:text-[34px]">
              {title}
            </h2>
            {subtitle && <p className="mx-auto mt-2.5 max-w-[620px] text-[14px] leading-relaxed text-[var(--color-muted)] sm:text-[15px]">{subtitle}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.cards.map((card) => {
              const Icon = CARD_ICONS[card.icon] || Star;
              return (
                <article key={card.id} className={`rifad-card-hover rounded-2xl border p-5 ${surface}`}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--rifad-cms-icon,var(--color-green-ink))]">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-extrabold">{text(card.title)}</h3>
                  <p className={`mt-2 text-sm leading-6 ${muted}`}>{text(card.text)}</p>
                </article>
              );
            })}
          </div>
          {cta && <div className="flex justify-center">{cta}</div>}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId} dir={dir} data-testid="cms-template-section" className="bg-[var(--color-canvas)]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className={`grid items-center gap-6 overflow-hidden rounded-3xl border p-6 sm:p-9 lg:grid-cols-2 ${surface}`}>
          <div>
            {eyebrow && <p className="text-[11px] font-extrabold tracking-[0.14em] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]">{eyebrow}</p>}
            <h2 id={headingId} className="mt-2 font-display text-[24px] font-black leading-tight sm:text-[34px]">
              {title}
            </h2>
            {subtitle && <p className={`mt-3 text-[15px] leading-7 ${muted}`}>{subtitle}</p>}
            {body && <p className={`mt-3 whitespace-pre-line text-[14.5px] leading-7 ${muted}`}>{body}</p>}
            {cta}
          </div>
          {c.image && (
            <div className="overflow-hidden rounded-2xl">
              <CmsImage value={c.image} alt={title} className="h-full max-h-[360px] w-full object-cover" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Renders homepage sections in the owner's published order, device visibility and date windows. */
export function CmsHomeSections({
  renderBuiltin,
}: {
  renderBuiltin: (key: HomeBuiltinSection, section: CmsHomeSection) => ReactNode;
}) {
  const { docs, nowMs } = useCms();
  return (
    <>
      {docs.homeSections.sections
        .filter((s) => isSectionLive(s, nowMs))
        .map((s) => {
          const node = s.kind === 'builtin' && s.builtin ? renderBuiltin(s.builtin, s) : <CmsTemplateSection section={s} />;
          if (!node) return null;
          const cls = deviceVisibilityClass(s.devices);
          return cls ? (
            <div key={s.id} className={cls} data-cms-section={s.id}>
              {node}
            </div>
          ) : (
            <Fragment key={s.id}>{node}</Fragment>
          );
        })}
    </>
  );
}
