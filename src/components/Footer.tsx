import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Mail, MapPin, Phone, X } from 'lucide-react';
import type { Breed, User } from '../types/marketplace';
import { trBreedName } from '../lib/bilingual';
import { BrandLogo } from './BrandLogo';
import { CmsRichText } from './cms/CmsPublic';
import { SOCIAL_LABELS, SocialGlyph } from './cms/CmsSocial';
import { useI18n } from '../lib/i18n';
import { useCms, useCmsNavigate } from '../lib/cms/context';
import { resolveLink } from '../lib/cms/links';
import type { FooterGroup, FooterLink } from '../lib/cms/types';
import { getRoleAwareFooterAccountLinks } from '../lib/marketplace-helpers';
import type { AuthMode, DashboardTab, PageView } from '../lib/router';

interface FooterProps {
  currentUser: User | null;
  breeds?: Breed[];
  compactTop?: boolean;
  onNavigate: (
    page: PageView,
    options?: {
      authMode?: AuthMode;
      dashboardTab?: DashboardTab;
      hash?: string;
      listingFilters?: { breedId?: string };
    }
  ) => void;
}

/** Literal class names so Tailwind keeps every column variant. */
const DESKTOP_COLUMNS: Record<number, string> = {
  0: 'lg:grid-cols-1',
  1: 'lg:grid-cols-[1.5fr_repeat(1,minmax(0,1fr))]',
  2: 'lg:grid-cols-[1.5fr_repeat(2,minmax(0,1fr))]',
  3: 'lg:grid-cols-[1.5fr_repeat(3,minmax(0,1fr))]',
  4: 'lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]',
  5: 'lg:grid-cols-[1.5fr_repeat(5,minmax(0,1fr))]',
  6: 'lg:grid-cols-[1.5fr_repeat(6,minmax(0,1fr))]',
};

const LINK_CLASS =
  'min-h-[38px] sm:min-h-[28px] inline-flex items-center py-0.5 text-start leading-snug font-medium text-[#FBFAF8]/80 hover:text-[#E4D1AB] underline decoration-transparent underline-offset-4 hover:decoration-[#C79A54]/80 rtl:hover:-translate-x-1 ltr:hover:translate-x-1 transition-all duration-200 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54]';
const LEGAL_LINK_CLASS =
  'font-medium hover:text-[#E4D1AB] underline decoration-transparent underline-offset-4 hover:decoration-[#C79A54]/80 transition-all duration-200 cursor-pointer';
const ICON_LINK_CLASS =
  'w-11 h-11 sm:w-9 sm:h-9 rounded-full border border-white/25 bg-white/5 hover:bg-[#C79A54]/25 hover:border-[#E4D1AB] hover:text-[#F5D69B] hover:-translate-y-0.5 grid place-items-center text-white/90 transition-all duration-200';

export function Footer({ currentUser, breeds = [], compactTop = false, onNavigate }: FooterProps) {
  const { dir, lang, t } = useI18n();
  const { docs, text } = useCms();
  const cmsNavigate = useCmsNavigate();
  const isEn = lang === 'en';
  const footer = docs.footer;
  const contact = docs.contact;
  const accountLinks = getRoleAwareFooterAccountLinks(currentUser?.role ?? null, lang);
  const footerBrand = text(docs.branding.name, t.brandName) || t.brandName;
  const footerDesc = text(footer.description, t.footerDescription);
  const footerCopy = text(footer.copyright, t.footerCopyright);
  const phoneClean = contact.phone.replace(/[^+\d]/g, '');
  const phoneLabel = contact.phoneDisplay || contact.phone;
  const waClean = contact.whatsapp.replace(/[^\d]/g, '');
  const contactEmail = contact.email;
  const address = footer.showAddress ? text(contact.address) : '';
  const socialLinks = footer.showSocialLinks ? contact.social.filter((entry) => entry.visible && entry.url) : [];

  const [agreementOpen, setAgreementOpen] = useState(false);
  const [openMobileGroups, setOpenMobileGroups] = useState<Record<string, boolean>>({});

  const toggleMobileGroup = (groupKey: string) => {
    setOpenMobileGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  useEffect(() => {
    if (!agreementOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAgreementOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [agreementOpen]);

  const breedLinks = (
    breeds.length > 0
      ? breeds
      : [
          { id: 'brd_naimi', name: 'نعيمي' },
          { id: 'brd_najdi', name: 'نجدي' },
          { id: 'brd_harri', name: 'حري' },
          { id: 'brd_ardhi', name: 'عارضي' },
          { id: 'brd_sawakni', name: 'سواكني' },
        ]
  )
    .filter((breed) => {
      const presentation = docs.catalog.breeds[breed.id];
      return presentation?.visible !== false && !presentation?.archived;
    })
    .slice(0, 5)
    .map((breed) => ({
      id: breed.id,
      label: text(docs.catalog.breeds[breed.id]?.name) || trBreedName(breed.name, lang),
    }));

  const agreement = docs.pages.agreement;
  const agreementPoints = agreement.sections.flatMap((section) =>
    (isEn && section.points.en.length ? section.points.en : section.points.ar).map((point) =>
      text({ ar: point, en: point })
    )
  );
  const agreementBody = isEn && agreement.body.en.length ? agreement.body.en : agreement.body.ar;

  const renderLink = (link: FooterLink, className: string): ReactNode => {
    const label = text(link.label);
    if (link.id === 'agreement' && !link.target) {
      return (
        <button type="button" onClick={() => setAgreementOpen(true)} className={className}>
          {label}
        </button>
      );
    }
    const resolved = resolveLink(link.target);
    if (resolved.kind === 'external') {
      return (
        <a href={resolved.href} target="_blank" rel="noopener noreferrer" className={className}>
          {label}
        </a>
      );
    }
    return (
      <button type="button" onClick={() => cmsNavigate(link.target)} className={className}>
        {label}
      </button>
    );
  };

  const groupTitle = (group: FooterGroup) => {
    if (group.kind === 'account') {
      return currentUser
        ? text(group.altTitle, t.footerAccountTitleUser)
        : text(group.title, t.footerAccountTitleVisitor);
    }
    return text(group.title);
  };

  const visibleGroups = footer.groups.filter((group) => group.visible);
  const legalLinks = footer.legalLinks.filter((link) => link.visible);

  return (
    <div className={compactTop ? 'mt-0' : 'mt-12'} dir={dir}>
      <footer className="relative bg-[var(--color-footer)] text-[#FBFAF8] transition-colors overflow-hidden">
        {footer.showPatternBackground && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full text-white/[0.045]"
        >
          <defs>
            <pattern id="saudi-sadu-band" width="48" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M0 12L12 2L24 12L36 2L48 12L36 22L24 12L12 22Z"
                fill="none"
                stroke="#E4D1AB"
                strokeOpacity="0.16"
                strokeWidth="1"
              />
              <path d="M12 7L17 12L12 17L7 12Z" fill="#E4D1AB" fillOpacity="0.09" />
              <path d="M36 7L41 12L36 17L31 12Z" fill="currentColor" />
            </pattern>
          </defs>
          <rect x="0" y="6" width="1200" height="24" fill="url(#saudi-sadu-band)" />
          <g transform="translate(36 84)" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path
              d="M16 210V92C16 48 52 22 86 22C120 22 156 48 156 92V210"
              stroke="#E4D1AB"
              strokeOpacity="0.16"
            />
            <path d="M34 210V100C34 66 58 44 86 44C114 44 138 66 138 100V210" />
            <path
              d="M24 22L36 8L48 22L60 8L72 22L86 6L100 22L112 8L124 22L136 8L148 22"
              stroke="#E4D1AB"
              strokeOpacity="0.16"
            />
            <path d="M86 210V108" strokeWidth="2.4" />
            <path d="M86 112C64 98 44 102 32 116" />
            <path d="M86 108C66 84 46 82 32 92" />
            <path d="M86 106C76 80 64 70 50 70" />
            <path d="M86 106C96 80 108 70 122 70" />
            <path d="M86 108C106 84 126 82 140 92" />
            <path d="M86 112C108 98 128 102 140 116" />
          </g>
        </svg>
        )}

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
          <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${DESKTOP_COLUMNS[Math.min(visibleGroups.length, 6)]} gap-6 sm:gap-7 lg:gap-6 pb-7 sm:pb-8 border-b border-white/10`}>
            {/* Brand Column */}
            <div className="sm:col-span-2 md:col-span-3 lg:col-span-1 space-y-4">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                aria-label={isEn ? `${footerBrand} — Home` : `${footerBrand} — الرئيسية`}
                className="group rifad-footer-brand-btn inline-flex cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C79A54]"
              >
                <span className="rifad-footer-brand-mark inline-flex w-[min(100%,212px)] max-w-[212px] shrink-0 items-center justify-start transition-opacity duration-200 group-hover:opacity-90">
                  <BrandLogo
                    variant={footer.logoVariant === 'darkBackground' ? 'header' : 'footer'}
                    surface="dark"
                    loading="lazy"
                    decorative={false}
                    className="h-auto w-full max-h-[46px] object-contain rtl:object-right ltr:object-left"
                  />
                </span>
              </button>

              <p className="text-sm text-[#FBFAF8]/80 max-w-md leading-relaxed">
                {footerDesc}
              </p>

              {address && (
                <p className="flex items-start gap-1.5 text-xs text-[#FBFAF8]/70 max-w-md leading-relaxed">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-[#C79A54]" aria-hidden="true" />
                  <span>{address}</span>
                </p>
              )}

              {(footer.showContactIcons || socialLinks.length > 0) && (
              <div
                className="flex flex-wrap items-center gap-2.5 pt-1"
                aria-label={isEn ? 'Direct Contact' : 'التواصل المباشر'}
              >
                {footer.showContactIcons && phoneClean && (
                <a
                  href={`tel:${phoneClean}`}
                  title={phoneLabel}
                  aria-label={isEn ? `Call ${phoneLabel}` : `اتصال على ${phoneLabel}`}
                  className={ICON_LINK_CLASS}
                >
                  <Phone size={16} aria-hidden="true" />
                </a>
                )}
                {footer.showContactIcons && waClean && (
                <a
                  href={`https://wa.me/${waClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={isEn ? `WhatsApp ${contact.whatsapp}` : `واتساب ${contact.whatsapp}`}
                  aria-label={isEn ? `WhatsApp ${contact.whatsapp}` : `تواصل عبر واتساب ${contact.whatsapp}`}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border border-white/25 bg-white/5 hover:bg-[#15803D]/35 hover:border-[#86EFAC]/75 hover:text-[#86EFAC] hover:-translate-y-0.5 grid place-items-center text-white/90 transition-all duration-200"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                  </svg>
                </a>
                )}
                {footer.showContactIcons && contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  title={contactEmail}
                  aria-label={
                    isEn
                      ? `Email ${contactEmail}`
                      : `البريد الإلكتروني ${contactEmail}`
                  }
                  className={ICON_LINK_CLASS}
                >
                  <Mail size={16} aria-hidden="true" />
                </a>
                )}
                {socialLinks.map((entry) => {
                  const label = isEn ? SOCIAL_LABELS[entry.platform].en : SOCIAL_LABELS[entry.platform].ar;
                  return (
                    <a
                      key={entry.id}
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={label}
                      aria-label={label}
                      className={ICON_LINK_CLASS}
                    >
                      <SocialGlyph platform={entry.platform} />
                    </a>
                  );
                })}
              </div>
              )}
            </div>

            {visibleGroups.map((group) => {
              const title = groupTitle(group);
              const isOpen = Boolean(openMobileGroups[group.id]);
              return (
                <div key={group.id} className="border-t border-white/10 pt-3 sm:border-t-0 sm:pt-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleMobileGroup(group.id)}
                    className="sm:hidden w-full min-h-[44px] flex items-center justify-between gap-2 text-sm font-semibold text-[#C79A54] cursor-pointer text-start"
                  >
                    <span>{title}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <h2 className="hidden sm:block text-sm font-medium text-[#C79A54] mb-3.5">
                    {title}
                  </h2>
                  <ul className={`${isOpen ? 'block pb-2' : 'hidden'} sm:block space-y-1.5 text-sm text-[#FBFAF8]/85`}>
                    {group.kind === 'breeds' &&
                      breedLinks.map((breed) => (
                        <li key={breed.id}>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('listings', { listingFilters: { breedId: breed.id } })
                            }
                            className={LINK_CLASS}
                          >
                            {t.footerLinkBreedAdsPrefix} {breed.label}
                          </button>
                        </li>
                      ))}
                    {group.kind === 'account' &&
                      accountLinks.map((link) => (
                        <li key={link.key}>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(link.page, {
                                authMode: link.authMode,
                                dashboardTab: link.dashboardTab,
                              })
                            }
                            className={LINK_CLASS}
                          >
                            {link.label}
                          </button>
                        </li>
                      ))}
                    {group.kind === 'links' &&
                      group.links
                        .filter((link) => link.visible)
                        .map((link) => <li key={link.id}>{renderLink(link, LINK_CLASS)}</li>)}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Bottom Copyright & Legal Links */}
          <div className="pt-6 md:pr-20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#FBFAF8]/70">
            <p>{footerCopy}</p>
            <nav
              aria-label={isEn ? 'Legal & support links' : 'روابط قانونية'}
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5"
            >
              {legalLinks.map((link, index) => (
                <span key={link.id} className="contents">
                  {index > 0 && (
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                  )}
                  {renderLink(link, LEGAL_LINK_CLASS)}
                </span>
              ))}
            </nav>
          </div>
        </div>
      </footer>

      {/* Service agreement modal */}
      {agreementOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setAgreementOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="souq-legal-modal-title"
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-[var(--color-surface)] text-[var(--color-ink)] border border-[var(--color-border)] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] pb-3">
              <div>
                <h2
                  id="souq-legal-modal-title"
                  className="font-display text-lg font-extrabold text-[var(--color-green-ink)]"
                >
                  {text(agreement.eyebrow)}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  {footerBrand}
                  {agreement.legal.showVersion && agreement.legal.version
                    ? ` · ${isEn ? 'Version' : 'الإصدار'} ${agreement.legal.version}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAgreementOpen(false)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-cream)] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[var(--color-ink)]">
              {text(agreement.summary)}
            </p>

            {agreementPoints.length > 0 && (
              <ul className="space-y-2.5 text-sm text-[var(--color-muted)] list-disc ps-5">
                {agreementPoints.map((point) => (
                  <li key={point} className="leading-relaxed">
                    {point}
                  </li>
                ))}
              </ul>
            )}

            {agreementBody.length > 0 && <CmsRichText blocks={agreementBody} className="text-sm" />}

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => {
                  setAgreementOpen(false);
                  onNavigate('contact');
                }}
                className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-sm font-semibold hover:bg-[var(--color-cream)] transition-colors cursor-pointer"
              >
                {t.helpContact}
              </button>
              <button
                type="button"
                onClick={() => setAgreementOpen(false)}
                className="px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {isEn ? 'Close' : 'فهمت'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
