import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { cmsApi, type CmsAuditEvent, type CmsOverview } from '../../../lib/cms/client';
import { PUBLIC_TRANSLATION_GROUPS } from '../../../lib/cms/translation-keys';
import type { CmsDocKey, CmsRevisionSummary, CmsScheduleSummary, TranslationsDoc } from '../../../lib/cms/types';
import { getBaseTranslation } from '../../../lib/i18n';
import {
  CmsButton,
  CmsCard,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  InlineAlert,
  LoadingBlock,
  StatusBadge,
  formatBytes,
  formatRiyadh,
  useAdminT,
} from './adminCmsUi';
import { docCapabilities, docLabel, revisionActionLabel, RevisionsDialog, type CmsPermissionSet } from './CmsDocumentWorkspace';
import type { FormEnv } from './CmsFormFields';
import type { CmsSubpageId } from './cmsEditorSchemas';
import { issuesAt } from './formPath';

export const DOC_TO_SUBPAGE: Record<CmsDocKey, CmsSubpageId> = {
  announcements: 'announcements',
  homeHero: 'hero',
  innerBanners: 'inner-banners',
  homeSections: 'home-sections',
  navigation: 'navigation',
  branding: 'branding',
  pages: 'pages',
  catalog: 'catalog',
  offerings: 'offerings',
  showcases: 'showcases',
  helpCenter: 'help-center',
  footer: 'footer',
  contact: 'contact',
  translations: 'translations',
  seo: 'seo',
  responsive: 'responsive',
};

/* ------------------------------------------------------------ Translations */

export function TranslationsEditor({
  value,
  onChange,
  env,
}: {
  value: TranslationsDoc;
  onChange: (next: TranslationsDoc) => void;
  env: FormEnv;
}) {
  const { t, isEn } = useAdminT();
  const [group, setGroup] = useState(PUBLIC_TRANSLATION_GROUPS[0]?.id || '');
  const [query, setQuery] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const overrides = value.overrides || {};

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = q ? PUBLIC_TRANSLATION_GROUPS : PUBLIC_TRANSLATION_GROUPS.filter((g) => g.id === group);
    return groups.flatMap((g) =>
      g.keys
        .map((key) => ({ key, group: g, base: getBaseTranslation(key) }))
        .filter((row) => row.base)
        .filter((row) => !onlyChanged || overrides[row.key])
        .filter((row) => {
          if (!q) return true;
          const o = overrides[row.key];
          return [row.key, row.base!.ar, row.base!.en, o?.ar || '', o?.en || ''].some((v) => v.toLowerCase().includes(q));
        })
    );
  }, [group, query, onlyChanged, overrides]);

  const setRow = (key: string, lang: 'ar' | 'en', text: string) => {
    const current = overrides[key] || { ar: '', en: '' };
    const nextEntry = { ...current, [lang]: text };
    const next = { ...overrides };
    if (!nextEntry.ar && !nextEntry.en) delete next[key];
    else next[key] = nextEntry;
    onChange({ ...value, overrides: next });
  };

  const changedCount = Object.keys(overrides).length;

  return (
    <CmsCard
      title={t('نصوص الواجهة العامة', 'Public interface strings')}
      description={t(
        'اكتب الترجمة البديلة فقط في الخانة التي تريد تغييرها؛ الخانات الفارغة تستخدم النص المعتمد (المعروض باهتاً). نصوص تسجيل الدخول والأمان والصلاحيات محمية ولا تظهر هنا.',
        'Only fill the fields you want to change; empty fields use the approved text (shown faded). Sign-in, security and permission strings are protected and not listed.'
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select className={`${INPUT_CLASS} w-auto`} value={group} onChange={(e) => setGroup(e.target.value)} aria-label={t('المجموعة', 'Group')} disabled={Boolean(query.trim())}>
            {PUBLIC_TRANSLATION_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {isEn ? g.labelEn : g.labelAr} ({g.keys.length})
              </option>
            ))}
          </select>
          <div className="relative min-w-[220px] flex-1">
            <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#64716B]" aria-hidden="true" />
            <input
              className={`${INPUT_CLASS} ps-8`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('ابحث في كل النصوص…', 'Search all strings…')}
              aria-label={t('بحث في النصوص', 'Search strings')}
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px]">
            <input type="checkbox" className="accent-[#176B53]" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
            {t(`المعدّلة فقط (${changedCount})`, `Changed only (${changedCount})`)}
          </label>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={t('لا توجد نصوص مطابقة', 'No matching strings')} />
        ) : (
          <ul className="divide-y divide-[#E3E8E4] rounded-lg border border-[#E3E8E4] dark:divide-[var(--color-border)] dark:border-[var(--color-border)]">
            {rows.map((row) => {
              const o = overrides[row.key];
              const issues = issuesAt(env.issues, ['overrides', row.key]);
              return (
                <li key={row.key} className="space-y-2 px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#103D35] dark:text-[var(--color-ink)]" dir="ltr">
                      {row.key}
                    </span>
                    <span className="flex items-center gap-2">
                      {o && <StatusBadge tone="draft">{t('معدّل', 'Changed')}</StatusBadge>}
                      {o && !env.readOnly && (
                        <CmsButton
                          size="sm"
                          variant="ghost"
                          icon={<RotateCcw size={12} aria-hidden="true" />}
                          onClick={() => {
                            const next = { ...overrides };
                            delete next[row.key];
                            onChange({ ...value, overrides: next });
                          }}
                        >
                          {t('النص المعتمد', 'Use approved')}
                        </CmsButton>
                      )}
                    </span>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <input
                      dir="rtl"
                      lang="ar"
                      className={INPUT_CLASS}
                      value={o?.ar || ''}
                      maxLength={400}
                      placeholder={row.base!.ar}
                      disabled={env.readOnly}
                      aria-label={`${row.key} — ${t('العربية', 'Arabic')}`}
                      onChange={(e) => setRow(row.key, 'ar', e.target.value)}
                    />
                    <input
                      dir="ltr"
                      lang="en"
                      className={INPUT_CLASS}
                      value={o?.en || ''}
                      maxLength={400}
                      placeholder={row.base!.en}
                      disabled={env.readOnly}
                      aria-label={`${row.key} — ${t('الإنجليزية', 'English')}`}
                      onChange={(e) => setRow(row.key, 'en', e.target.value)}
                    />
                  </div>
                  {issues.map((issue, i) => (
                    <p key={i} role="alert" className="text-[11.5px] font-semibold text-[#B42318]">
                      {issue.message}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </CmsCard>
  );
}

/* ------------------------------------------------------------ Overview */

export function CmsOverviewPage({
  onOpen,
  onOpenAdminSection,
}: {
  onOpen: (subpage: CmsSubpageId) => void;
  onOpenAdminSection?: (section: string) => void;
}) {
  const { t, l, isEn } = useAdminT();
  const [data, setData] = useState<CmsOverview | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    cmsApi
      .overview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : t('تعذر تحميل النظرة العامة', 'Failed to load overview')));
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <InlineAlert tone="error" action={<CmsButton size="sm" onClick={load}>{t('إعادة المحاولة', 'Retry')}</CmsButton>}>{error}</InlineAlert>;
  if (!data) return <LoadingBlock label={t('جارٍ التحميل…', 'Loading…')} />;

  const pending = data.schedules.filter((s) => s.status === 'pending' || s.status === 'running');

  return (
    <div className="space-y-4">
      {!data.schemaReady && (
        <InlineAlert tone="error" title={t('جداول نظام المحتوى غير مهيأة في قاعدة البيانات', 'CMS tables are not initialised in the database')}>
          {t('يجب تطبيق ترحيل قاعدة البيانات 0019 قبل تفعيل الحفظ والنشر.', 'Apply database migration 0019 before saving and publishing.')}
        </InlineAlert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('أقسام بمسودات غير منشورة', 'Areas with drafts')} value={String(data.drafts)} />
        <StatCard label={t('عمليات نشر مجدولة', 'Scheduled publications')} value={String(pending.length)} />
        <StatCard label={t('صور المكتبة', 'Library images')} value={`${data.media.count} · ${formatBytes(data.media.totalBytes)}`} />
        <StatCard label={t('التوقيت المعتمد', 'Timezone')} value={data.timezone} />
      </div>

      <CmsCard
        title={t('حالة أقسام المحتوى', 'Content areas')}
        actions={
          <CmsButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} onClick={load}>
            {t('تحديث', 'Refresh')}
          </CmsButton>
        }
      >
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {data.documents.map((doc) => (
            <li key={doc.key}>
              <button
                type="button"
                onClick={() => onOpen(DOC_TO_SUBPAGE[doc.key])}
                className="w-full cursor-pointer rounded-lg border border-[#E3E8E4] bg-white p-3 text-start hover:border-[#176B53] focus-visible:outline-2 focus-visible:outline-[#C4A16B] dark:bg-transparent dark:border-[var(--color-border)]"
              >
                <span className="block text-[13px] font-bold text-[#192B26] dark:text-[var(--color-ink)]">{l(docLabel(doc.key))}</span>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  {doc.publishedVersion > 0 ? (
                    <StatusBadge tone="published">v{doc.publishedVersion}</StatusBadge>
                  ) : doc.source === 'legacy' ? (
                    <StatusBadge tone="legacy">{t('مستورد', 'Imported')}</StatusBadge>
                  ) : (
                    <StatusBadge tone="default">{t('افتراضي معتمد', 'Approved default')}</StatusBadge>
                  )}
                  {doc.hasDraft && <StatusBadge tone="draft">{t('مسودة', 'Draft')}</StatusBadge>}
                  {doc.pendingSchedules > 0 && <StatusBadge tone="scheduled">{t('مجدول', 'Scheduled')}</StatusBadge>}
                </span>
                <span className="mt-1 block text-[11px] text-[#64716B]">
                  {doc.publishedAt
                    ? `${t('آخر نشر', 'Last published')}: ${formatRiyadh(doc.publishedAt, isEn)}${doc.publishedBy ? ` — ${doc.publishedBy.name}` : ''}`
                    : t('لم يُنشر بعد من نظام المحتوى', 'Not yet published from the CMS')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </CmsCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <CmsCard title={t('النشر المجدول القادم', 'Upcoming scheduled publications')}>
          {pending.length === 0 ? (
            <p className="text-[12.5px] text-[#64716B]">{t('لا توجد عمليات مجدولة.', 'Nothing scheduled.')}</p>
          ) : (
            <ul className="space-y-1.5 text-[12.5px]">
              {pending.map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-2 rounded-md border border-[#E3E8E4] px-2.5 py-1.5">
                  <span>{l(docLabel(s.docKey))}</span>
                  <span className="text-[#64716B]">{formatRiyadh(s.runAt, isEn)}</span>
                </li>
              ))}
            </ul>
          )}
        </CmsCard>
        <CmsCard title={t('آخر التغييرات', 'Recent changes')}>
          <AuditList items={data.recentAudit} />
        </CmsCard>
      </div>

      {onOpenAdminSection && (
        <CmsCard
          title={t('أنظمة مرتبطة (المصدر المعتمد)', 'Related authoritative systems')}
          description={t(
            'هذه البيانات تُدار من أقسامها الأصلية لتجنب ازدواجية الإدارة؛ نظام المحتوى يتحكم في طريقة عرضها فقط.',
            'This data is managed in its original sections to avoid duplicate management; the CMS only controls presentation.'
          )}
        >
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'content', label: t('الأسئلة الشائعة', 'FAQ') },
              { id: 'catalog', label: t('التصنيفات والسلالات (البيانات)', 'Catalog data') },
              { id: 'commissions', label: t('العمولات وإعدادات العروض', 'Commissions & offer settings') },
              { id: 'newsletter-campaigns', label: t('النشرة البريدية', 'Newsletter') },
            ].map((link) => (
              <CmsButton key={link.id} size="sm" icon={<ExternalLink size={13} aria-hidden="true" />} onClick={() => onOpenAdminSection(link.id)}>
                {link.label}
              </CmsButton>
            ))}
          </div>
        </CmsCard>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E3E8E4] bg-white px-4 py-3 dark:bg-[var(--color-surface)] dark:border-[var(--color-border)]">
      <p className="text-[11.5px] font-semibold text-[#64716B]">{label}</p>
      <p className="mt-1 text-[18px] font-extrabold tabular-nums text-[#103D35] dark:text-[var(--color-ink)]">{value}</p>
    </div>
  );
}

function AuditList({ items }: { items: CmsAuditEvent[] }) {
  const { t, l, isEn } = useAdminT();
  if (!items.length) return <p className="text-[12.5px] text-[#64716B]">{t('لا توجد تغييرات مسجلة بعد.', 'No recorded changes yet.')}</p>;
  return (
    <ul className="space-y-1.5">
      {items.map((e) => (
        <li key={e.id} className="rounded-md border border-[#E3E8E4] px-2.5 py-1.5 text-[12px] dark:border-[var(--color-border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{e.summary}</span>
            <span className="text-[11px] text-[#64716B]">{formatRiyadh(e.createdAt, isEn)}</span>
          </div>
          <p className="text-[11px] text-[#64716B]">
            {e.actorName || t('النظام', 'System')}
            {e.docKey ? ` · ${l(docLabel(e.docKey as CmsDocKey))}` : ''} · <span dir="ltr">{e.action}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------ Drafts & schedules */

export function CmsSchedulesPage({
  perms,
  onOpen,
  onNotify,
}: {
  perms: CmsPermissionSet;
  onOpen: (subpage: CmsSubpageId) => void;
  onNotify?: (message: string) => void;
}) {
  const { t, l, isEn } = useAdminT();
  const [overview, setOverview] = useState<CmsOverview | null>(null);
  const [schedules, setSchedules] = useState<CmsScheduleSummary[] | null>(null);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState<CmsScheduleSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    Promise.all([cmsApi.overview(), cmsApi.schedules()])
      .then(([ov, sc]) => {
        setOverview(ov);
        setSchedules(sc.schedules);
      })
      .catch((err) => setError(err instanceof Error ? err.message : ''));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <InlineAlert tone="error">{error}</InlineAlert>;
  if (!overview || !schedules) return <LoadingBlock label={t('جارٍ التحميل…', 'Loading…')} />;

  const drafts = overview.documents.filter((d) => d.hasDraft);
  const pending = schedules.filter((s) => s.status === 'pending' || s.status === 'running');
  const past = schedules.filter((s) => s.status !== 'pending' && s.status !== 'running').slice(0, 40);
  const statusTone = (s: CmsScheduleSummary) =>
    s.status === 'published' ? 'published' : s.status === 'failed' ? 'failed' : s.status === 'cancelled' ? 'archived' : 'scheduled';
  const statusLabel: Record<string, string> = {
    pending: t('بانتظار الموعد', 'Pending'),
    running: t('جارٍ النشر', 'Running'),
    published: t('نُشر', 'Published'),
    cancelled: t('أُلغي', 'Cancelled'),
    failed: t('فشل', 'Failed'),
  };

  return (
    <div className="space-y-4">
      <CmsCard
        title={t('المسودات غير المنشورة', 'Unpublished drafts')}
        description={t('المسودات لا يراها الزوار حتى تُنشر أو يحين موعد جدولتها.', 'Visitors cannot see drafts until they are published or their schedule runs.')}
        actions={
          <CmsButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} onClick={load}>
            {t('تحديث', 'Refresh')}
          </CmsButton>
        }
      >
        {drafts.length === 0 ? (
          <p className="text-[12.5px] text-[#64716B]">{t('لا توجد مسودات معلقة.', 'No pending drafts.')}</p>
        ) : (
          <ul className="space-y-1.5">
            {drafts.map((d) => (
              <li key={d.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E3E8E4] px-3 py-2 text-[12.5px]">
                <span>
                  <span className="font-semibold">{l(docLabel(d.key))}</span>
                  <span className="text-[#64716B]">
                    {' '}
                    · {t('آخر تعديل', 'Updated')} {formatRiyadh(d.draftUpdatedAt, isEn)}
                    {d.draftUpdatedBy ? ` — ${d.draftUpdatedBy.name}` : ''}
                  </span>
                </span>
                <CmsButton size="sm" onClick={() => onOpen(DOC_TO_SUBPAGE[d.key])}>
                  {t('فتح للمراجعة والنشر', 'Open to review & publish')}
                </CmsButton>
              </li>
            ))}
          </ul>
        )}
      </CmsCard>

      <CmsCard title={t('النشر المجدول', 'Scheduled publications')} description={t('بتوقيت الرياض. تُنفذ تلقائياً مرة واحدة فقط حتى عند إعادة تشغيل الخادم.', 'Riyadh time. Each runs exactly once, even across server restarts.')}>
        {pending.length === 0 ? (
          <p className="text-[12.5px] text-[#64716B]">{t('لا توجد عمليات مجدولة.', 'Nothing scheduled.')}</p>
        ) : (
          <ul className="space-y-1.5">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E3E8E4] px-3 py-2 text-[12.5px]">
                <span>
                  <span className="font-semibold">{l(docLabel(s.docKey))}</span> · {formatRiyadh(s.runAt, isEn)}
                  {s.note ? ` — ${s.note}` : ''}
                  <span className="text-[#64716B]"> · {s.createdBy?.name || ''}</span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge tone="scheduled">{statusLabel[s.status]}</StatusBadge>
                  {docCapabilities(perms, s.docKey).schedule && s.status === 'pending' && (
                    <CmsButton size="sm" variant="danger" onClick={() => setCancelTarget(s)}>
                      {t('إلغاء', 'Cancel')}
                    </CmsButton>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CmsCard>

      <CmsCard title={t('سجل الجدولة', 'Schedule history')}>
        {past.length === 0 ? (
          <p className="text-[12.5px] text-[#64716B]">{t('لا يوجد سجل بعد.', 'No history yet.')}</p>
        ) : (
          <ul className="space-y-1.5">
            {past.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E3E8E4] px-3 py-2 text-[12px]">
                <span>
                  <span className="font-semibold">{l(docLabel(s.docKey))}</span> · {formatRiyadh(s.runAt, isEn)}
                  {s.resultVersion ? ` · v${s.resultVersion}` : ''}
                  {s.lastError ? <span className="text-[#B42318]"> · {s.lastError}</span> : null}
                </span>
                <StatusBadge tone={statusTone(s)}>{statusLabel[s.status]}</StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </CmsCard>

      <ConfirmDialog
        open={cancelTarget !== null}
        title={t('إلغاء النشر المجدول؟', 'Cancel scheduled publication?')}
        message={t('لن يُنشر هذا المحتوى في الموعد المحدد. تبقى المسودة كما هي.', 'This content will not be published at the scheduled time. The draft is kept.')}
        confirmLabel={t('إلغاء الجدولة', 'Cancel schedule')}
        tone="danger"
        busy={busy}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (!cancelTarget) return;
          setBusy(true);
          cmsApi
            .cancelSchedule(cancelTarget.id)
            .then(() => {
              onNotify?.(t('تم إلغاء الجدولة', 'Schedule cancelled'));
              load();
            })
            .catch((err) => setError(err instanceof Error ? err.message : ''))
            .finally(() => {
              setBusy(false);
              setCancelTarget(null);
            });
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------ History */

export function CmsHistoryPage({ perms, onNotify }: { perms: CmsPermissionSet; onNotify?: (message: string) => void }) {
  const { t, l, isEn } = useAdminT();
  const [revisions, setRevisions] = useState<CmsRevisionSummary[] | null>(null);
  const [docFilter, setDocFilter] = useState<'' | CmsDocKey>('');
  const [error, setError] = useState('');
  const [openDoc, setOpenDoc] = useState<CmsDocKey | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [audit, setAudit] = useState<{ items: CmsAuditEvent[]; total: number } | null>(null);
  const [auditOffset, setAuditOffset] = useState(0);

  const load = useCallback(() => {
    setError('');
    cmsApi
      .allRevisions()
      .then((res) => setRevisions(res.revisions))
      .catch((err) => setError(err instanceof Error ? err.message : ''));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    cmsApi
      .audit(30, auditOffset)
      .then(setAudit)
      .catch(() => setAudit({ items: [], total: 0 }));
  }, [auditOffset]);

  const docs = Array.from(new Set((revisions || []).map((r) => r.docKey)));
  const shown = (revisions || []).filter((r) => !docFilter || r.docKey === docFilter);
  const caps = openDoc ? docCapabilities(perms, openDoc) : null;

  return (
    <div className="space-y-4">
      <CmsCard
        title={t('كل الإصدارات المنشورة', 'All published revisions')}
        description={t('كل نشر أو استعادة يُحفظ كإصدار كامل يمكن مقارنته واستعادته.', 'Every publish or restore is kept as a full revision you can compare and restore.')}
        actions={
          <>
            <select className={`${INPUT_CLASS} w-auto`} value={docFilter} onChange={(e) => setDocFilter(e.target.value as '' | CmsDocKey)} aria-label={t('القسم', 'Area')}>
              <option value="">{t('كل الأقسام', 'All areas')}</option>
              {docs.map((d) => (
                <option key={d} value={d}>
                  {l(docLabel(d))}
                </option>
              ))}
            </select>
            <CmsButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} onClick={load}>
              {t('تحديث', 'Refresh')}
            </CmsButton>
          </>
        }
      >
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {revisions === null ? (
          <LoadingBlock label={t('جارٍ التحميل…', 'Loading…')} />
        ) : shown.length === 0 ? (
          <EmptyState title={t('لا توجد إصدارات بعد', 'No revisions yet')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[12.5px]">
              <thead className="text-[#64716B]">
                <tr className="border-b border-[#E3E8E4]">
                  <th className="px-2 py-2 text-start font-semibold">{t('القسم', 'Area')}</th>
                  <th className="px-2 py-2 text-start font-semibold">{t('الإصدار', 'Version')}</th>
                  <th className="px-2 py-2 text-start font-semibold">{t('الإجراء', 'Action')}</th>
                  <th className="px-2 py-2 text-start font-semibold">{t('بواسطة', 'By')}</th>
                  <th className="px-2 py-2 text-start font-semibold">{t('التاريخ', 'Date')}</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-[#E3E8E4] last:border-0">
                    <td className="px-2 py-2 font-semibold">{l(docLabel(r.docKey))}</td>
                    <td className="px-2 py-2 tabular-nums">v{r.version}</td>
                    <td className="px-2 py-2">{l(revisionActionLabel(r.action))}</td>
                    <td className="px-2 py-2">{r.createdBy?.name || t('النظام', 'System')}</td>
                    <td className="px-2 py-2 text-[#64716B]">{formatRiyadh(r.createdAt, isEn)}</td>
                    <td className="px-2 py-2 text-end">
                      <CmsButton size="sm" onClick={() => setOpenDoc(r.docKey)}>
                        {t('مقارنة واستعادة', 'Compare & restore')}
                      </CmsButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CmsCard>

      <CmsCard title={t('سجل تدقيق نظام المحتوى', 'CMS audit log')} description={t('من غيّر ماذا ومتى (بدون أي بيانات سرية).', 'Who changed what and when (no secrets recorded).')}>
        {audit === null ? (
          <LoadingBlock label={t('جارٍ التحميل…', 'Loading…')} />
        ) : (
          <div className="space-y-3">
            <AuditList items={audit.items} />
            {audit.total > 30 && (
              <div className="flex items-center justify-between text-[12px] text-[#64716B]">
                <span className="tabular-nums">
                  {auditOffset + 1}–{Math.min(auditOffset + 30, audit.total)} / {audit.total}
                </span>
                <span className="flex gap-2">
                  <CmsButton size="sm" disabled={auditOffset === 0} onClick={() => setAuditOffset(Math.max(0, auditOffset - 30))}>
                    {t('الأحدث', 'Newer')}
                  </CmsButton>
                  <CmsButton size="sm" disabled={auditOffset + 30 >= audit.total} onClick={() => setAuditOffset(auditOffset + 30)}>
                    {t('الأقدم', 'Older')}
                  </CmsButton>
                </span>
              </div>
            )}
          </div>
        )}
      </CmsCard>

      {openDoc && caps && (
        <RevisionsDialog
          open
          docKey={openDoc}
          canRestore={caps.restore && caps.edit}
          canPublish={caps.publish}
          busy={restoring}
          onClose={() => setOpenDoc(null)}
          onRestore={(id, mode) => {
            setRestoring(true);
            cmsApi
              .restore(id, mode)
              .then(() => {
                onNotify?.(mode === 'publish' ? t('تمت الاستعادة والنشر', 'Restored and published') : t('تمت الاستعادة إلى المسودة', 'Restored to draft'));
                setOpenDoc(null);
                load();
              })
              .catch((err) => setError(err instanceof Error ? err.message : ''))
              .finally(() => setRestoring(false));
          }}
        />
      )}
    </div>
  );
}
