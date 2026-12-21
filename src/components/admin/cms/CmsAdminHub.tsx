import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookText,
  CalendarClock,
  Contact,
  FileSearch,
  Globe,
  History,
  Image as ImageIcon,
  Images,
  Languages,
  LayoutDashboard,
  LayoutList,
  Menu,
  Palette,
  PanelBottom,
  PanelTop,
  Search,
  Shapes,
  Smartphone,
  Sparkles,
  Tags,
  type LucideIcon,
} from 'lucide-react';
import { cmsApi, CmsApiError } from '../../../lib/cms/client';
import type { Breed, Category, Listing, SellerProfile } from '../../../types/marketplace';
import {
  AdminCmsLocaleContext,
  CmsButton,
  ConfirmDialog,
  INPUT_CLASS,
  InlineAlert,
  LoadingBlock,
  useAdminT,
} from './adminCmsUi';
import { CmsHistoryPage, CmsOverviewPage, CmsSchedulesPage, TranslationsEditor } from './CmsAdminPages';
import { CmsDocumentWorkspace, makePermissionSet, type CmsPermissionSet } from './CmsDocumentWorkspace';
import { FieldList, type FormEnv } from './CmsFormFields';
import { CmsMediaIndexProvider, CmsMediaLibraryPage } from './CmsMediaLibrary';
import {
  CMS_SUBPAGES,
  PAGES_SECTIONS,
  buildSettingsSearchIndex,
  pagesSectionFields,
  type CmsSubpageId,
} from './cmsEditorSchemas';

const SUBPAGE_ICONS: Record<CmsSubpageId, LucideIcon> = {
  overview: LayoutDashboard,
  announcements: Bell,
  hero: Images,
  'inner-banners': PanelTop,
  'home-sections': LayoutList,
  navigation: Menu,
  branding: Palette,
  logos: Sparkles,
  pages: BookText,
  media: ImageIcon,
  catalog: Tags,
  offerings: Shapes,
  showcases: Sparkles,
  'help-center': BookText,
  footer: PanelBottom,
  contact: Contact,
  translations: Languages,
  seo: FileSearch,
  responsive: Smartphone,
  schedules: CalendarClock,
  history: History,
};

const NAV_GROUPS: Array<{ label: { ar: string; en: string }; items: CmsSubpageId[] }> = [
  { label: { ar: 'عام', en: 'General' }, items: ['overview'] },
  { label: { ar: 'الصفحة الرئيسية', en: 'Homepage' }, items: ['announcements', 'hero', 'home-sections'] },
  { label: { ar: 'الصفحات والمحتوى', en: 'Pages & content' }, items: ['inner-banners', 'pages', 'catalog', 'offerings', 'showcases', 'help-center'] },
  { label: { ar: 'الهوية والتنقل', en: 'Identity & navigation' }, items: ['branding', 'logos', 'navigation', 'footer', 'contact'] },
  { label: { ar: 'اللغة والظهور', en: 'Language & visibility' }, items: ['translations', 'seo', 'responsive'] },
  { label: { ar: 'الوسائط', en: 'Media' }, items: ['media'] },
  { label: { ar: 'النشر والإصدارات', en: 'Publishing & history' }, items: ['schedules', 'history'] },
];

const STORAGE_KEY = 'rifad_cms_admin_subpage';

export interface CmsAdminHubProps {
  isEn: boolean;
  categories: Category[];
  breeds: Breed[];
  listings: Listing[];
  sellers: SellerProfile[];
  onNotify?: (message: string) => void;
  onOpenAdminSection?: (section: string) => void;
}

export function CmsAdminHub(props: CmsAdminHubProps) {
  return (
    <AdminCmsLocaleContext.Provider value={{ isEn: props.isEn }}>
      <CmsMediaIndexProvider>
        <HubInner {...props} />
      </CmsMediaIndexProvider>
    </AdminCmsLocaleContext.Provider>
  );
}

function initialSubpage(): CmsSubpageId {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY) as CmsSubpageId | null;
    if (stored && CMS_SUBPAGES.some((p) => p.id === stored)) return stored;
  } catch {
    // Storage may be unavailable (private mode).
  }
  return 'overview';
}

function HubInner({ categories, breeds, listings, sellers, onNotify, onOpenAdminSection }: CmsAdminHubProps) {
  const { t, l, isEn } = useAdminT();
  const [perms, setPerms] = useState<CmsPermissionSet | null>(null);
  const [schemaReady, setSchemaReady] = useState(true);
  const [meError, setMeError] = useState<{ message: string; forbidden: boolean } | null>(null);
  const [active, setActive] = useState<CmsSubpageId>(initialSubpage);
  const [pagesSection, setPagesSection] = useState(PAGES_SECTIONS[0].id);
  const [dirty, setDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<CmsSubpageId | null>(null);
  const [query, setQuery] = useState('');
  const searchIndex = useMemo(() => buildSettingsSearchIndex(), []);

  useEffect(() => {
    cmsApi
      .me()
      .then((res) => {
        setPerms(makePermissionSet(res.staffRole, res.permissions));
        setSchemaReady(res.schemaReady);
      })
      .catch((err) =>
        setMeError({
          message: err instanceof Error ? err.message : '',
          forbidden: err instanceof CmsApiError && err.status === 403,
        })
      );
  }, []);

  const envOptions: FormEnv['options'] = useMemo(
    () => ({
      categories: categories.map((c) => ({ value: c.id, label: c.parentId ? `— ${c.name}` : c.name })),
      breeds: breeds.map((b) => ({ value: b.id, label: b.name })),
      listings: listings
        .filter((li) => (li as { status?: string }).status === undefined || (li as { status?: string }).status === 'published')
        .slice(0, 300)
        .map((li) => ({ value: li.id, label: li.title })),
      breeders: sellers.map((s) => ({ value: s.userId, label: s.displayName })),
    }),
    [categories, breeds, listings, sellers]
  );

  const commitNav = useCallback((id: CmsSubpageId) => {
    setActive(id);
    setQuery('');
    setDirty(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  }, []);

  const go = (id: CmsSubpageId) => {
    if (id === active) return;
    if (dirty) setPendingNav(id);
    else commitNav(id);
  };

  const onDirtyChange = useCallback((next: boolean) => setDirty(next), []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const out: Array<{ subpage: CmsSubpageId; text: string }> = [];
    for (const page of CMS_SUBPAGES) {
      if (`${page.label.ar} ${page.label.en} ${page.description.ar} ${page.description.en} ${page.keywords}`.toLowerCase().includes(q)) {
        const key = `${page.id}:page`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ subpage: page.id, text: l(page.label) });
        }
      }
    }
    for (const entry of searchIndex) {
      if (`${entry.label.ar} ${entry.label.en}`.toLowerCase().includes(q)) {
        const text = l(entry.label);
        const key = `${entry.subpage}:${text}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ subpage: entry.subpage, text });
        }
      }
    }
    return out.slice(0, 30);
  }, [query, searchIndex, l]);

  if (meError) {
    return (
      <InlineAlert tone={meError.forbidden ? 'warning' : 'error'} title={meError.forbidden ? t('لا تملك صلاحية الوصول إلى نظام إدارة المحتوى', 'You do not have access to the content management system') : meError.message}>
        {meError.forbidden &&
          t(
            'يتطلب هذا القسم صلاحية "عرض المحتوى" على الأقل. اطلب من المالك أو المدير العام منحك الدور المناسب من إدارة الصلاحيات.',
            'This area needs at least the "view content" permission. Ask the owner or a general admin to assign you the right role.'
          )}
      </InlineAlert>
    );
  }
  if (!perms) return <LoadingBlock label={t('جارٍ تحميل نظام إدارة المحتوى…', 'Loading the content management system…')} />;

  const def = CMS_SUBPAGES.find((p) => p.id === active) || CMS_SUBPAGES[0];
  const pagesDef = PAGES_SECTIONS.find((s) => s.id === pagesSection) || PAGES_SECTIONS[0];

  const renderActive = () => {
    switch (def.id) {
      case 'overview':
        return <CmsOverviewPage onOpen={go} onOpenAdminSection={onOpenAdminSection} />;
      case 'media':
        return <CmsMediaLibraryPage canManage={perms.has('cms:media')} onNotify={onNotify} />;
      case 'schedules':
        return <CmsSchedulesPage perms={perms} onOpen={go} onNotify={onNotify} />;
      case 'history':
        return <CmsHistoryPage perms={perms} onNotify={onNotify} />;
      case 'translations':
        return (
          <CmsDocumentWorkspace
            key={def.id}
            docKey="translations"
            title={def.label}
            description={def.description}
            perms={perms}
            envOptions={envOptions}
            previewPath={def.previewPath}
            onDirtyChange={onDirtyChange}
            onNotify={onNotify}
            render={({ value, onChange, env }) => <TranslationsEditor value={value} onChange={onChange} env={env} />}
          />
        );
      case 'pages':
        return (
          <CmsDocumentWorkspace
            key={def.id}
            docKey="pages"
            title={def.label}
            description={def.description}
            perms={perms}
            envOptions={envOptions}
            previewPath={pagesDef.previewPath}
            onDirtyChange={onDirtyChange}
            onNotify={onNotify}
            legalNote
            render={({ value, onChange, env }) => (
              <div className="space-y-4">
                <div role="tablist" aria-label={t('الصفحة', 'Page')} className="flex flex-wrap gap-1.5 rounded-xl border border-[#E3E8E4] bg-white p-1.5 dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
                  {PAGES_SECTIONS.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      role="tab"
                      aria-selected={pagesSection === section.id}
                      onClick={() => setPagesSection(section.id)}
                      className={`h-8 rounded-lg px-3 text-[12.5px] font-semibold cursor-pointer ${
                        pagesSection === section.id ? 'bg-[#103D35] text-white' : 'text-[#64716B] hover:bg-[#F7F8F6]'
                      }`}
                    >
                      {l(section.label)}
                      {section.legal ? ' ⚖' : ''}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl border border-[#E3E8E4] bg-white p-4 dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
                  <FieldList fields={pagesSectionFields(pagesSection)} parent={value} onChange={onChange} path={[]} env={env} />
                </div>
              </div>
            )}
          />
        );
      default:
        if (!def.docKey || !def.fields) return null;
        return (
          <CmsDocumentWorkspace
            key={def.id}
            docKey={def.docKey}
            title={def.label}
            description={def.description}
            perms={perms}
            envOptions={envOptions}
            previewPath={def.previewPath}
            onDirtyChange={onDirtyChange}
            onNotify={onNotify}
            legalNote={def.legalNote}
            aside={def.aside}
            render={({ value, onChange, env }) => (
              <div className="rounded-xl border border-[#E3E8E4] bg-white p-4 dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
                <FieldList fields={def.fields!} parent={value} onChange={onChange} path={[]} env={env} />
              </div>
            )}
          />
        );
    }
  };

  return (
    <div className="space-y-4" data-testid="cms-admin-hub">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-extrabold text-[#103D35] dark:text-[var(--color-ink)]">
            {t('التصميم وإدارة المحتوى', 'Design & Content Management')}
          </h2>
          <p className="text-[12.5px] text-[#64716B]">
            {t(
              'تحكم كامل في محتوى الموقع وصوره وهويته مع مسودات ومعاينة ونشر مجدول وسجل إصدارات — دون المساس بالتصميم المعتمد أو الأمان.',
              'Full control of site content, images and identity with drafts, preview, scheduled publishing and revisions — without touching the approved design or security.'
            )}
          </p>
        </div>
        <div className="relative w-full max-w-sm">
          <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#64716B]" aria-hidden="true" />
          <input
            className={`${INPUT_CLASS} ps-8`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('ابحث في الإعدادات (مثال: الشعار، واتساب، البانر)…', 'Search settings (e.g. logo, WhatsApp, banner)…')}
            aria-label={t('البحث في الإعدادات', 'Search settings')}
          />
          {results.length > 0 && (
            <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-[#E3E8E4] bg-white p-1 shadow-lg dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]" role="listbox">
              {results.map((r) => {
                const page = CMS_SUBPAGES.find((p) => p.id === r.subpage)!;
                return (
                  <li key={`${r.subpage}-${r.text}`}>
                    <button
                      type="button"
                      onClick={() => go(r.subpage)}
                      className="flex w-full cursor-pointer flex-col items-start rounded-md px-2.5 py-1.5 text-start hover:bg-[#F7F8F6] dark:hover:bg-white/5"
                    >
                      <span className="text-[12.5px] font-semibold text-[#192B26] dark:text-[var(--color-ink)]">{r.text}</span>
                      <span className="text-[11px] text-[#64716B]">{l(page.label)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {query.trim() && results.length === 0 && (
            <p className="absolute z-20 mt-1 w-full rounded-lg border border-[#E3E8E4] bg-white px-3 py-2 text-[12px] text-[#64716B] shadow-lg">
              {t('لا توجد نتائج', 'No results')}
            </p>
          )}
        </div>
      </div>

      {!schemaReady && (
        <InlineAlert tone="error" title={t('جداول نظام المحتوى غير مهيأة', 'CMS tables are not initialised')}>
          {t('يتعذر الحفظ والنشر حتى يُطبّق ترحيل قاعدة البيانات 0019.', 'Saving and publishing are unavailable until database migration 0019 is applied.')}
        </InlineAlert>
      )}

      <div className="grid gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
        <nav aria-label={t('أقسام إدارة المحتوى', 'Content management sections')} className="lg:sticky lg:top-4 lg:self-start">
          <div className="flex gap-1.5 overflow-x-auto pb-1 lg:block lg:space-y-3 lg:overflow-visible lg:pb-0">
            {NAV_GROUPS.map((group) => (
              <div key={group.label.en} className="contents lg:block">
                <p className="hidden px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wide text-[#64716B] lg:block">{l(group.label)}</p>
                <ul className="contents lg:block lg:space-y-0.5">
                  {group.items.map((id) => {
                    const page = CMS_SUBPAGES.find((p) => p.id === id)!;
                    const Icon = SUBPAGE_ICONS[id] || Globe;
                    const selected = active === id;
                    return (
                      <li key={id} className="shrink-0 lg:shrink">
                        <button
                          type="button"
                          aria-current={selected ? 'page' : undefined}
                          onClick={() => go(id)}
                          className={`flex w-full cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-start text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-[#C4A16B] ${
                            selected
                              ? 'bg-[#103D35] text-white'
                              : 'text-[#192B26] hover:bg-[#F7F8F6] dark:text-[var(--color-ink)] dark:hover:bg-white/5'
                          }`}
                        >
                          <Icon size={15} className="shrink-0" aria-hidden="true" />
                          <span className="lg:truncate">{l(page.label)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>
        <div className="min-w-0">{renderActive()}</div>
      </div>

      <ConfirmDialog
        open={pendingNav !== null}
        title={t('لديك تعديلات غير محفوظة', 'You have unsaved changes')}
        message={t('إذا غادرت الآن ستفقد التعديلات غير المحفوظة في هذا القسم. احفظ المسودة أولاً للاحتفاظ بها.', 'Leaving now discards unsaved edits in this area. Save the draft first to keep them.')}
        confirmLabel={t('المغادرة دون حفظ', 'Leave without saving')}
        tone="danger"
        onClose={() => setPendingNav(null)}
        onConfirm={() => {
          if (pendingNav) commitNav(pendingNav);
          setPendingNav(null);
        }}
      >
        <CmsButton size="sm" variant="ghost" onClick={() => setPendingNav(null)}>
          {t('البقاء والحفظ', 'Stay and save')}
        </CmsButton>
      </ConfirmDialog>
    </div>
  );
}
