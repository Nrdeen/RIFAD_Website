import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { PAGE_COPY_GROUPS } from '../../../lib/cms/page-copy';
import type { PagesDoc } from '../../../lib/cms/types';
import { CmsButton, EmptyState, INPUT_CLASS, StatusBadge, TEXTAREA_CLASS, useAdminT } from './adminCmsUi';
import type { FormEnv } from './CmsFormFields';
import { issuesAt } from './formPath';

/** Overrides for registered secondary page copy; empty fields keep the approved text (shown faded). */
export function PageCopyEditor({
  value,
  onChange,
  env,
}: {
  value: PagesDoc;
  onChange: (next: PagesDoc) => void;
  env: FormEnv;
}) {
  const { t, l } = useAdminT();
  const [group, setGroup] = useState(PAGE_COPY_GROUPS[0].id);
  const [query, setQuery] = useState('');
  const copy = value.copy || {};

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = q ? PAGE_COPY_GROUPS : PAGE_COPY_GROUPS.filter((g) => g.id === group);
    return groups.flatMap((g) =>
      g.entries.filter((entry) => {
        if (!q) return true;
        const o = copy[entry.key];
        return [entry.key, entry.label.ar, entry.label.en, entry.builtin.ar, entry.builtin.en, o?.ar || '', o?.en || ''].some((v) =>
          v.toLowerCase().includes(q)
        );
      })
    );
  }, [group, query, copy]);

  const setEntry = (key: string, lang: 'ar' | 'en', text: string) => {
    const current = copy[key] || { ar: '', en: '' };
    const nextEntry = { ...current, [lang]: text };
    const next = { ...copy };
    if (!nextEntry.ar && !nextEntry.en) delete next[key];
    else next[key] = nextEntry;
    onChange({ ...value, copy: next });
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[#64716B]">
        {t(
          'عناوين ونصوص الأقسام الثانوية في صفحات الخدمات وكيف يعمل السوق والباقات. اترك الحقل فارغاً للإبقاء على النص المعتمد المعروض باهتاً.',
          'Secondary section titles and copy on the services, how-it-works and pricing pages. Leave a field empty to keep the approved text shown faded.'
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={`${INPUT_CLASS} w-auto`}
          value={group}
          disabled={Boolean(query.trim())}
          onChange={(e) => setGroup(e.target.value as typeof group)}
          aria-label={t('الصفحة', 'Page')}
        >
          {PAGE_COPY_GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {l(g.label)} ({g.entries.length})
            </option>
          ))}
        </select>
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[#64716B]" aria-hidden="true" />
          <input
            className={`${INPUT_CLASS} ps-8`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('ابحث في النصوص…', 'Search text…')}
            aria-label={t('بحث في نصوص الصفحات', 'Search page text')}
          />
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={t('لا توجد نصوص مطابقة', 'No matching text')} />
      ) : (
        <ul className="divide-y divide-[#E3E8E4] rounded-lg border border-[#E3E8E4] dark:divide-[var(--color-border)] dark:border-[var(--color-border)]">
          {rows.map((entry) => {
            const o = copy[entry.key];
            const issues = issuesAt(env.issues, ['copy', entry.key]);
            const Field = entry.multiline ? 'textarea' : 'input';
            return (
              <li key={entry.key} data-cms-field={`copy.${entry.key}`} className="space-y-2 px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#192B26] dark:text-[var(--color-ink)]">{l(entry.label)}</span>
                  <span className="flex items-center gap-2">
                    {o && <StatusBadge tone="draft">{t('معدّل', 'Changed')}</StatusBadge>}
                    {o && !env.readOnly && (
                      <CmsButton
                        size="sm"
                        variant="ghost"
                        icon={<RotateCcw size={12} aria-hidden="true" />}
                        onClick={() => {
                          const next = { ...copy };
                          delete next[entry.key];
                          onChange({ ...value, copy: next });
                        }}
                      >
                        {t('النص المعتمد', 'Use approved')}
                      </CmsButton>
                    )}
                  </span>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {(['ar', 'en'] as const).map((lang) => (
                    <Field
                      key={lang}
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      lang={lang}
                      className={entry.multiline ? TEXTAREA_CLASS : INPUT_CLASS}
                      rows={entry.multiline ? 3 : undefined}
                      maxLength={600}
                      value={o?.[lang] || ''}
                      placeholder={entry.builtin[lang] || (lang === 'en' ? t('(تعرض العربية حالياً)', '(Arabic shown today)') : '')}
                      disabled={env.readOnly}
                      aria-label={`${l(entry.label)} — ${lang === 'ar' ? t('العربية', 'Arabic') : t('الإنجليزية', 'English')}`}
                      onChange={(e: { target: { value: string } }) => setEntry(entry.key, lang, e.target.value)}
                    />
                  ))}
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
  );
}
