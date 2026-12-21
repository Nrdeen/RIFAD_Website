import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api, getCsrfToken } from '../../lib/api';
import { formatRelativeArabicTime } from '../../lib/format';
import type {
  AdminPeriodPreset,
  AdminReportCapabilities,
  AdminReportFormat,
  AdminReportJobSummary,
  AdminReportTypeId,
} from '../../types/marketplace';

interface Props {
  isEn?: boolean;
  onNotify?: (msg: string) => void;
  onOpenAiCommand?: () => void;
}

const PERIODS: { id: AdminPeriodPreset; ar: string; en: string }[] = [
  { id: 'today', ar: 'اليوم', en: 'Today' },
  { id: '7d', ar: '7 أيام', en: '7 days' },
  { id: '30d', ar: '30 يوماً', en: '30 days' },
  { id: 'previous_month', ar: 'الشهر السابق', en: 'Last month' },
];

const FORMAT_LABELS: Record<AdminReportFormat, string> = {
  pdf: 'PDF Document',
  xlsx: 'Excel Workbook',
  csv: 'CSV Dataset',
};

export function AdminIntelligentReportsSection({ isEn = false, onNotify, onOpenAiCommand }: Props) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const locale = isEn ? 'en' : 'ar';

  const [caps, setCaps] = useState<AdminReportCapabilities | null>(null);
  const [jobs, setJobs] = useState<AdminReportJobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [reportType, setReportType] = useState<AdminReportTypeId>('executive');
  const [format, setFormat] = useState<AdminReportFormat>('pdf');
  const [preset, setPreset] = useState<AdminPeriodPreset>('7d');
  const [confirmed, setConfirmed] = useState(false);
  const [search, setSearch] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [c, j] = await Promise.all([api.adminReportsCapabilities(), api.adminReportsListJobs()]);
      setCaps(c.capabilities);
      setJobs(j.jobs);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : t('تعذر تحميل التقارير', 'Failed to load reports'));
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = jobs.filter((job) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      job.titleAr.includes(search) ||
      job.titleEn.toLowerCase().includes(q) ||
      job.reportType.toLowerCase().includes(q)
    );
  });

  async function handleCreate() {
    if (!confirmed) {
      onNotify?.(
        t('أكّد التوليد قبل إنشاء الملف.', 'Please confirm file generation before creating the report.')
      );
      return;
    }
    setCreating(true);
    try {
      await api.adminReportsPreviewIntent({
        reportType,
        format,
        locale,
        preset,
      });
      const { job } = await api.adminReportsCreateJob({
        reportType,
        format,
        locale,
        preset,
        confirmed: true,
      });
      onNotify?.(
        t(`التقرير جاهز للتنزيل: ${job.id.slice(0, 8)}`, `Report ready: ${job.id.slice(0, 8)}`)
      );
      setConfirmed(false);
      await refresh();
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : t('فشل إنشاء التقرير', 'Failed to generate report'));
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.adminReportsDeleteJob(id);
      await refresh();
      onNotify?.(t('تم حذف التقرير من الأرشيف.', 'Report removed from archive.'));
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : t('تعذر الحذف', 'Failed to delete report'));
    }
  }

  function download(id: string, fmt: AdminReportFormat) {
    const url = api.adminReportsDownloadUrl(id, fmt);
    const token = getCsrfToken();
    const a = document.createElement('a');
    a.href = token ? `${url}&_csrf=${encodeURIComponent(token)}` : url;
    a.rel = 'noopener';
    a.click();
    onNotify?.(t('بدأ تجهيز تنزيل الملف.', 'Preparing report download.'));
  }

  const selectedTemplate = caps?.reportTypes.find((r) => r.id === reportType);

  return (
    <div className="space-y-3" data-testid="admin-intelligent-reports-center">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[var(--color-ink)] leading-tight">
            {t('مركز التقارير الذكية', 'Intelligent Reports Center')}
          </h1>
          <p className="text-[11.5px] text-[var(--color-muted)] mt-0.5">
            {t(
              'توليد وتصدير تقارير PDF وExcel وCSV من لقطة تحليلات موثقة — تنفيذ يدوي فوري بدون جدولة تلقائية.',
              'Generate and export PDF, Excel, and CSV reports from verified analytics snapshots — on-demand only.'
            )}
          </p>
        </div>

        {onOpenAiCommand && (
          <button
            type="button"
            onClick={onOpenAiCommand}
            data-testid="admin-reports-link-ai-command"
            className="h-7 px-2.5 rounded-md border border-[var(--color-gold)]/55 bg-[var(--color-gold-soft)] hover:bg-[#F3ECE0] text-[11.5px] font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={12} className="text-[var(--color-gold-ink)]" aria-hidden="true" />
            <span>{t('مركز الذكاء الإداري', 'AI Command Center')}</span>
            <ArrowUpRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Report Templates Grid */}
      {caps && caps.reportTypes.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[11.5px] font-semibold text-[var(--color-muted)]">
            {t('قوالب التقارير المتاحة', 'Available report templates')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {caps.reportTypes.map((rt) => {
              const active = reportType === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => {
                    setReportType(rt.id);
                    if (!rt.formats.includes(format) && rt.formats[0]) {
                      setFormat(rt.formats[0]);
                    }
                  }}
                  className={`text-start rounded-lg border p-3 cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--color-green)] bg-[var(--color-green-soft)]/50'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-canvas)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[var(--color-ink)] leading-snug">
                      {isEn ? rt.titleEn : rt.titleAr}
                    </span>
                    {active && (
                      <CheckCircle2 size={14} className="text-[var(--color-green)] shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1.5 text-[10.5px] font-mono uppercase text-[var(--color-subtle)]">
                    {rt.formats.join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Report Builder Form */}
      <section className="mirbah-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--color-ink)]">
              {t('إنشاء تقرير جديد', 'Generate a report')}
            </h2>
            {selectedTemplate && (
              <p className="text-[11.5px] text-[var(--color-subtle)] mt-0.5">
                {t('القالب المحدد:', 'Selected template:')}{' '}
                <strong className="text-[var(--color-ink)] font-medium">
                  {isEn ? selectedTemplate.titleEn : selectedTemplate.titleAr}
                </strong>
              </p>
            )}
          </div>
          <span className="text-[11.5px] text-[var(--color-subtle)] tabular-nums">
            {t(`الحد الأقصى: ${caps?.maxActiveJobs ?? 30} تقريراً محفوظاً`, `Archive limit: ${caps?.maxActiveJobs ?? 30} active jobs`)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
          <label className="text-[12px]">
            <span className="block font-medium text-[var(--color-muted)] mb-1">
              {t('نوع التقرير', 'Report type')}
            </span>
            <select
              className="w-full h-9 border border-[var(--color-border)] rounded-md px-2.5 bg-[var(--color-canvas)] text-[13px]"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as AdminReportTypeId)}
              data-testid="admin-reports-type"
            >
              {(caps?.reportTypes || []).map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {isEn ? rt.titleEn : rt.titleAr}
                </option>
              ))}
            </select>
          </label>

          <label className="text-[12px]">
            <span className="block font-medium text-[var(--color-muted)] mb-1">
              {t('صيغة الملف', 'Export format')}
            </span>
            <select
              className="w-full h-9 border border-[var(--color-border)] rounded-md px-2.5 bg-[var(--color-canvas)] text-[13px]"
              value={format}
              onChange={(e) => setFormat(e.target.value as AdminReportFormat)}
              data-testid="admin-reports-format"
            >
              <option value="pdf">PDF ({FORMAT_LABELS.pdf})</option>
              <option value="xlsx">Excel ({FORMAT_LABELS.xlsx})</option>
              <option value="csv">CSV ({FORMAT_LABELS.csv})</option>
            </select>
          </label>

          <label className="text-[12px]">
            <span className="block font-medium text-[var(--color-muted)] mb-1">
              {t('الفترة الزمنية', 'Reporting period')}
            </span>
            <select
              className="w-full h-9 border border-[var(--color-border)] rounded-md px-2.5 bg-[var(--color-canvas)] text-[13px]"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AdminPeriodPreset)}
              data-testid="admin-reports-period"
            >
              {PERIODS.map((p) => (
                <option key={p.id} value={p.id}>
                  {isEn ? p.en : p.ar}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={creating}
            onClick={() => void handleCreate()}
            data-testid="admin-reports-create"
            className="h-9 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white px-4 text-[12.5px] font-medium disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {creating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{creating ? t('جاري التوليد...', 'Generating...') : t('إنشاء التقرير', 'Create report')}</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-[12px] text-[var(--color-muted)] cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            data-testid="admin-reports-confirm"
            className="w-3.5 h-3.5 accent-[#103D35]"
          />
          <span>
            {t(
              'أؤكد توليد الملف من لقطة التحليلات الثابتة وحفظه في أرشيف التقارير.',
              'I confirm generating this file from a fixed analytics snapshot.'
            )}
          </span>
        </label>
      </section>

      {/* Report Archive Table */}
      <section className="mirbah-card overflow-hidden">
        <div className="p-3.5 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-semibold text-[var(--color-ink)] inline-flex items-center gap-2">
            <FileText size={14} className="text-[var(--color-subtle)]" aria-hidden="true" />
            <span>{t(`أرشيف التقارير (${filtered.length})`, `Report archive (${filtered.length})`)}</span>
          </h2>
          <div className="relative w-full sm:w-72">
            <Search
              size={13}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              className="w-full h-8 border border-[var(--color-border)] rounded-md ps-8 pe-3 bg-[var(--color-canvas)] text-[12px]"
              placeholder={t('بحث في الأرشيف...', 'Search archive...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="admin-reports-search"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--color-gold)]" aria-hidden="true" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('لا توجد تقارير في الأرشيف بعد.', 'No reports generated yet.')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="text-start">{t('التقرير', 'REPORT')}</th>
                  <th className="text-start">{t('الصيغة', 'FORMAT')}</th>
                  <th className="text-start">{t('الحالة', 'STATUS')}</th>
                  <th className="text-end">{t('تاريخ الإنشاء', 'CREATED')}</th>
                  <th className="text-end">{t('إجراءات', 'ACTIONS')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((job) => {
                  const statusTone =
                    job.status === 'ready'
                      ? 'text-[var(--admin-pos)]'
                      : job.status === 'failed'
                      ? 'text-[var(--admin-neg)]'
                      : 'text-[var(--admin-warn)]';
                  return (
                    <tr key={job.id} data-testid={`admin-report-row-${job.id.slice(0, 8)}`}>
                      <td>
                        <p className="font-semibold text-[var(--color-ink)]">
                          {isEn ? job.titleEn : job.titleAr}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--color-subtle)] mt-0.5">
                          {job.id} · {job.reportType}
                        </p>
                      </td>
                      <td className="font-mono text-[11.5px] uppercase text-[var(--color-muted)]">
                        {job.format}
                      </td>
                      <td data-testid="admin-reports-job-status">
                        <span className={`text-[12px] font-medium ${statusTone}`}>
                          {job.status}
                        </span>
                      </td>
                      <td className="text-end text-[var(--color-subtle)] tabular-nums whitespace-nowrap">
                        {formatRelativeArabicTime(job.createdAt, locale)}
                      </td>
                      <td className="text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {job.status === 'ready' && (
                            <button
                              type="button"
                              onClick={() => download(job.id, job.format)}
                              data-testid="admin-reports-download"
                              aria-label={t('تنزيل', 'Download')}
                              className="h-7 px-2.5 rounded-md border border-[var(--color-border)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download size={12} aria-hidden="true" />
                              <span>{t('تنزيل', 'Download')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDelete(job.id)}
                            data-testid="admin-reports-delete"
                            aria-label={t('حذف', 'Delete')}
                            className="h-7 w-7 rounded-md border border-[var(--color-border)] hover:bg-[var(--admin-neg-bg)] text-[var(--color-muted)] hover:text-[var(--admin-neg)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}