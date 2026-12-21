import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  Heart,
  HelpCircle,
  Info,
  LayoutDashboard,
  Lock,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { FAQ } from '../../types/marketplace';
import { useI18n } from '../../lib/i18n';
import type { PageView } from '../../lib/router';
import { useCms, useCmsNavigate } from '../../lib/cms/context';
import {
  applyHelpContentTokens,
  articlesForCategory,
  helpArticleBySlug,
  helpArticlePath,
  helpCategoryBySlug,
  helpCategoryPath,
  publishedHelpArticles,
  publishedHelpFaqs,
  searchHelpCenter,
  visibleHelpCategories,
} from '../../lib/cms/help-center';
import type { BilingualBlocks, HelpArticle, PageIconKey } from '../../lib/cms/types';
import { CmsRichText } from '../cms/CmsPublic';
import { DynamicHeroBanner } from '../DynamicHeroBanner';

const PAGE_ICONS: Record<PageIconKey, LucideIcon> = {
  shield: ShieldCheck,
  check: ShieldCheck,
  file: FileText,
  lock: Lock,
  search: Search,
  heart: Heart,
  dashboard: LayoutDashboard,
  info: Info,
};

function useLocalizedBlocks() {
  const { isEn } = useI18n();
  const { text } = useCms();
  const blocks = (value: BilingualBlocks) => (isEn && value.en.length ? value.en : value.ar);
  return { text, blocks };
}

export interface HelpCenterViewProps {
  faqs: FAQ[];
  articleSlug: string | null;
  categorySlug: string | null;
  onNavigate: (page: PageView) => void;
  onOpenHelpPath: (path: string) => void;
}

function ArticleBody({
  article,
  rate,
  onOpenHelpPath,
}: {
  article: HelpArticle;
  rate: number;
  onOpenHelpPath: (path: string) => void;
}) {
  const { dir, isEn } = useI18n();
  const { text, blocks } = useLocalizedBlocks();
  const cmsNavigate = useCmsNavigate();
  const related = article.relatedArticleIds;
  const { docs } = useCms();
  const pub = publishedHelpArticles(docs.helpCenter);

  const cat = docs.helpCenter.categories.find((c) => c.id === article.categoryId);

  return (
    <article className="max-w-3xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-5">
      <nav aria-label={isEn ? 'Breadcrumb' : 'مسار التنقل'} className="text-xs text-[var(--color-muted)] flex flex-wrap items-center gap-1 pt-2">
        <button type="button" className="font-bold hover:text-[#96734B] cursor-pointer" onClick={() => onOpenHelpPath('/help')}>
          {isEn ? 'Help Center' : 'مركز المساعدة'}
        </button>
        <span aria-hidden="true">/</span>
        {cat && (
          <>
            <button
              type="button"
              className="font-bold hover:text-[#96734B] cursor-pointer"
              onClick={() => onOpenHelpPath(helpCategoryPath(cat.slug))}
            >
              {text(cat.title)}
            </button>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="text-[var(--color-ink)] line-clamp-1">{text(article.title)}</span>
      </nav>

      <header className="space-y-2 border-b border-[var(--color-border)]/60 pb-4">
        <h1
          id="help-article-title"
          className="font-display text-xl sm:text-2xl font-extrabold text-[#4E3B29] dark:text-[#E4D1AB] leading-snug"
        >
          {text(article.title)}
        </h1>
        <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed">
          {applyHelpContentTokens(text(article.description), { commissionRatePercent: rate })}
        </p>
      </header>

      <div className="space-y-6 pb-8">
        {article.steps.length > 0 && (
          <ol className="space-y-3">
            {article.steps.map((step, idx) => (
              <li
                key={step.id}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex gap-3"
              >
                <span className="font-display text-sm font-extrabold text-[#C79A54] tabular-nums shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                    {text(step.title)}
                  </h3>
                  <p className="text-sm text-[var(--color-muted)] mt-1 leading-relaxed">
                    {applyHelpContentTokens(text(step.body), { commissionRatePercent: rate })}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {article.sections.map((section) => {
          const bodyBlocks = blocks(section.paragraphs);
          if (!text(section.heading) && bodyBlocks.length === 0) return null;
          return (
            <section key={section.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2">
              {text(section.heading) && (
                <h2 className="font-display text-base font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                  {text(section.heading)}
                </h2>
              )}
              {bodyBlocks.length > 0 && (
                <div className="text-sm text-[var(--color-muted)] leading-relaxed">
                  <CmsRichText blocks={bodyBlocks} />
                </div>
              )}
            </section>
          );
        })}

        {article.videoUrl && (
          <p className="text-sm">
            <a
              href={article.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#96734B] hover:underline"
            >
              {isEn ? 'Watch video guide' : 'شاهد فيديو الإرشاد'}
            </a>
          </p>
        )}

        {article.featureCta && (article.featureCta.label.ar || article.featureCta.label.en) && (
          <button
            type="button"
            onClick={() => cmsNavigate(article.featureCta!.target)}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#4E3B29] hover:bg-[#96734B] text-white text-sm font-extrabold cursor-pointer"
          >
            {text(article.featureCta.label)}
          </button>
        )}

        {related.length > 0 && (
          <aside className="rounded-2xl bg-[var(--color-cream)]/60 border border-[var(--color-border)] p-4 space-y-2">
            <h2 className="font-display text-sm font-extrabold text-[#4E3B29]">
              {isEn ? 'Related articles' : 'مقالات ذات صلة'}
            </h2>
            <ul className="space-y-1">
              {related
                .map((id) => pub.find((a) => a.id === id))
                .filter(Boolean)
                .map((rel) => (
                  <li key={rel!.id}>
                    <button
                      type="button"
                      className="text-sm font-bold text-[#96734B] hover:underline cursor-pointer text-start"
                      onClick={() => onOpenHelpPath(helpArticlePath(rel!.slug))}
                    >
                      {text(rel!.title)}
                    </button>
                  </li>
                ))}
            </ul>
          </aside>
        )}

        <p className="text-[11px] text-[var(--color-muted)]">
          {isEn ? 'Last updated' : 'آخر تحديث'}:{' '}
          {new Date(article.updatedAt).toLocaleDateString(isEn ? 'en-GB' : 'ar-SA')}
        </p>

        <button
          type="button"
          onClick={() => onOpenHelpPath('/help')}
          className="text-sm font-bold text-[#96734B] inline-flex items-center gap-1 cursor-pointer"
        >
          {dir === 'rtl' ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
          {isEn ? 'Back to Help Center' : 'العودة لمركز المساعدة'}
        </button>
      </div>
    </article>
  );
}

export function HelpCenterView({
  faqs: _legacyFaqs,
  articleSlug,
  categorySlug,
  onNavigate,
  onOpenHelpPath,
}: HelpCenterViewProps) {
  const { dir, isEn } = useI18n();
  const { docs, text, config } = useCms();
  const helpPage = docs.pages.help;
  const hc = docs.helpCenter;
  const rate = config.authoritative?.commissionRatePercent ?? 0;
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const DirArrow = isEn ? ArrowRight : ArrowLeft;
  const categories = visibleHelpCategories(hc);
  const cmsFaqs = publishedHelpFaqs(hc);

  const article = articleSlug ? helpArticleBySlug(hc, articleSlug) : null;
  const category = categorySlug ? helpCategoryBySlug(hc, categorySlug) : null;

  const searchHits = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return searchHelpCenter(hc, q, { categorySlug: categoryFilter });
  }, [hc, query, categoryFilter]);

  const popular = useMemo(() => {
    const pub = publishedHelpArticles(hc);
    return hc.popularArticleIds
      .map((id) => pub.find((a) => a.id === id))
      .filter(Boolean) as HelpArticle[];
  }, [hc]);

  if (article) {
    return (
      <section dir={dir} className="bg-[var(--color-canvas)] py-5 sm:py-8">
        <ArticleBody article={article} rate={rate} onOpenHelpPath={onOpenHelpPath} />
      </section>
    );
  }

  const categoryArticles = category ? articlesForCategory(hc, category.id) : [];
  const heroBreadcrumbs = [
    { label: isEn ? 'Home' : 'الرئيسية', onClick: () => onNavigate('home') },
    { label: text(hc.homeTitle), onClick: category ? () => onOpenHelpPath('/help') : undefined },
    ...(category ? [{ label: text(category.title) }] : []),
  ];

  return (
    <section dir={dir} className="bg-[var(--color-canvas)] transition-colors">
      <DynamicHeroBanner
        pageKey="help"
        breadcrumbs={heroBreadcrumbs}
        contextLabel={category ? text(category.title) : text(hc.homeHeading)}
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#4E3B29] hover:bg-[#96734B] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
            >
              <span>{text(helpPage.primaryCta)}</span>
              <DirArrow size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('how')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] border border-[var(--color-border)]/45 text-[var(--color-ink)] text-xs sm:text-sm font-bold cursor-pointer shadow-xs transition-colors"
            >
              {isEn ? 'How it works' : 'كيف يعمل'}
            </button>
          </>
        }
      />

      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-9 space-y-7">
        <div className="space-y-3">
          <div className="relative w-full">
            <Search
              size={16}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? text({ ar: helpPage.searchPlaceholder.ar, en: 'Search help topics…' })
                  : text(helpPage.searchPlaceholder)
              }
              className="w-full h-11 sm:h-12 ps-9 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[#C79A54] shadow-xs"
              aria-label={text(helpPage.searchPlaceholder)}
            />
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter(null)}
              className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                categoryFilter === null
                  ? 'bg-[#C79A54] border-[#C79A54] text-[#1A140D]'
                  : 'border-[var(--color-border)] text-[var(--color-muted)]'
              }`}
            >
              {isEn ? 'All' : 'الكل'}
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.slug)}
                className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer max-w-full truncate ${
                  categoryFilter === c.slug
                    ? 'bg-[#C79A54] border-[#C79A54] text-[#1A140D]'
                    : 'border-[var(--color-border)] text-[var(--color-muted)]'
              }`}
              >
                {text(c.title)}
              </button>
            ))}
          </div>
        </div>

        {query.trim() && (
          <div className="space-y-2">
            <h2 className="font-display text-sm font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
              {isEn ? 'Search results' : 'نتائج البحث'}
            </h2>
            {searchHits.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">
                {isEn ? 'No matches—try another phrase or contact support.' : 'لا نتائج—جرّب عبارة أخرى أو تواصل مع الدعم.'}
              </p>
            ) : (
              <ul className="space-y-2">
                {searchHits.map((hit) => (
                  <li key={`${hit.kind}-${hit.id}`}>
                    <button
                      type="button"
                      className="w-full text-start rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[#C79A54]/60 cursor-pointer"
                      onClick={() => {
                        if (hit.kind === 'article' && hit.slug) onOpenHelpPath(helpArticlePath(hit.slug));
                        else onOpenHelpPath('/help');
                      }}
                    >
                      <span className="block text-sm font-extrabold text-[var(--color-ink)]">
                        {isEn ? hit.titleEn || hit.titleAr : hit.titleAr || hit.titleEn}
                      </span>
                      <span className="block text-xs text-[var(--color-muted)] line-clamp-2 mt-0.5">
                        {isEn ? hit.excerptEn || hit.excerptAr : hit.excerptAr || hit.excerptEn}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {!query.trim() && category && (
          <div className="space-y-4">
            <header className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                {text(category.title)}
              </h2>
              <p className="text-sm text-[var(--color-muted)] leading-relaxed max-w-2xl">
                {text(category.description)}
              </p>
            </header>
            <ul className="grid gap-3 sm:grid-cols-2">
              {categoryArticles.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => onOpenHelpPath(helpArticlePath(a.slug))}
                    className="w-full h-full text-start rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[#96734B]/50 cursor-pointer space-y-1"
                  >
                    <span className="font-display text-sm font-extrabold text-[#4E3B29] dark:text-[#E4D1AB] line-clamp-2">
                      {text(a.title)}
                    </span>
                    <span className="text-xs text-[var(--color-muted)] line-clamp-2">
                      {applyHelpContentTokens(text(a.description), { commissionRatePercent: rate })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!query.trim() && !category && (
          <>
            {popular.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-base font-extrabold text-[#4E3B29] dark:text-[#E4D1AB] flex items-center gap-2">
                  <BookOpen size={18} className="text-[#C79A54]" aria-hidden="true" />
                  {isEn ? 'Popular topics' : 'مواضيع شائعة'}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {popular.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onOpenHelpPath(helpArticlePath(a.slug))}
                      className="min-h-[36px] px-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-bold hover:border-[#C79A54] cursor-pointer max-w-full truncate"
                    >
                      {text(a.title)}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="font-display text-base font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                {isEn ? 'Browse by category' : 'تصفح حسب الفئة'}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => {
                  const Icon = PAGE_ICONS[c.icon] || Info;
                  const count = articlesForCategory(hc, c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenHelpPath(helpCategoryPath(c.slug))}
                      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-start hover:border-[#96734B]/45 cursor-pointer flex gap-3 items-start"
                    >
                      <span className="w-9 h-9 rounded-lg bg-[#4E3B29]/10 text-[#96734B] flex items-center justify-center shrink-0">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-sm font-extrabold text-[var(--color-ink)] line-clamp-2">
                          {text(c.title)}
                        </span>
                        <span className="block text-[11px] text-[var(--color-muted)] mt-0.5 line-clamp-2">
                          {text(c.description)}
                        </span>
                        <span className="block text-[10px] font-bold text-[#C79A54] mt-1 tabular-nums">
                          {count} {isEn ? 'articles' : 'مقال'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-base font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                {isEn ? 'Getting started' : 'البدء السريع'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('how')}
                className="w-full rounded-2xl border border-[#C79A54]/35 bg-gradient-to-br from-[#4E3B29]/08 to-[#C79A54]/12 p-4 text-start cursor-pointer hover:border-[#C79A54]"
              >
                <span className="font-display text-sm font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
                  {isEn ? 'How RIFAD works — buyer, seller & breeder' : 'كيف يعمل رِفاد — مشتري وبائع ومربٍ'}
                </span>
                <span className="block text-xs text-[var(--color-muted)] mt-1">
                  {isEn ? 'Step-by-step journeys with real actions only.' : 'مسارات خطوة بخطوة بإجراءات حقيقية فقط.'}
                </span>
              </button>
            </section>
          </>
        )}

        {!query.trim() && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-extrabold text-[#4E3B29] dark:text-[#E4D1AB]">
              {isEn ? 'Frequently asked questions' : 'الأسئلة الشائعة'}
            </h2>
            <div className="space-y-2">
              {cmsFaqs.map((item) => {
                const expanded = openFaqId === item.id;
                const q = text(item.question);
                const a = applyHelpContentTokens(text(item.answer), { commissionRatePercent: rate });
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaqId(expanded ? null : item.id)}
                      className="w-full p-4 text-start flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--color-cream)]/40 transition-colors"
                    >
                      <span className="font-display text-sm font-extrabold text-[var(--color-ink)]">{q}</span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-[#96734B] transition-transform ${expanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {expanded && (
                      <div className="px-4 pb-4 pt-0 text-sm text-[var(--color-muted)] leading-relaxed border-t border-[var(--color-border)]/60">
                        {a}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <div className="rounded-2xl bg-[var(--color-cream)]/70 border border-[var(--color-border)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <HelpCircle size={22} className="text-[#96734B] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                {text(helpPage.stillNeedTitle)}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-muted)]">{text(helpPage.stillNeedText)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#4E3B29] hover:bg-[#96734B] text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            {text(helpPage.stillNeedCta)}
          </button>
        </div>
      </div>
    </section>
  );
}