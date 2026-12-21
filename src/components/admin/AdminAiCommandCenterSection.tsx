import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Clock,
  FileText,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import type {
  AdminAiConversationSummary,
  AdminAnalyticsSnapshot,
  AdminExecutiveBrief,
  AdminMetricReading,
  AdminPeriodPreset,
  AdminPeriodQuery,
} from '../../types/marketplace';

interface ChatLine {
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  isEn?: boolean;
  onNotify?: (msg: string) => void;
  onOpenReports?: () => void;
}

const PERIODS: { id: AdminPeriodPreset; ar: string; en: string }[] = [
  { id: 'today', ar: 'اليوم', en: 'Today' },
  { id: 'yesterday', ar: 'أمس', en: 'Yesterday' },
  { id: '7d', ar: '7 أيام', en: '7 days' },
  { id: '30d', ar: '30 يوماً', en: '30 days' },
  { id: 'current_month', ar: 'الشهر الحالي', en: 'This month' },
  { id: 'previous_month', ar: 'الشهر السابق', en: 'Last month' },
  { id: 'year', ar: 'السنة', en: 'Year' },
];

const SUGGESTED_PROMPTS = [
  {
    ar: 'لخّص حالة العمولات المعلقة والفروقات المالية هذا الأسبوع',
    en: 'Summarize pending 1% commissions and variances this week',
  },
  {
    ar: 'ما هي الإعلانات والبلاغات التي تتطلب تدخلاً إدارياً عاجلاً؟',
    en: 'Which listings and moderation reports need urgent action?',
  },
  {
    ar: 'قارن أداء الإعلانات المنشورة والمباعة مع الفترة السابقة',
    en: 'Compare published and sold listing volume vs prior period',
  },
];

function kpiMetrics(snapshot: AdminAnalyticsSnapshot | null): AdminMetricReading[] {
  if (!snapshot) return [];
  const want = ['users_total', 'listings_pending', 'reports_open', 'sellers_verified', 'commissions_pending'];
  return want
    .map((id) => snapshot.metrics.find((m) => m.id === id))
    .filter(Boolean) as AdminMetricReading[];
}

function chartRows(snapshot: AdminAnalyticsSnapshot | null, isEn: boolean): { label: string; value: number; color: string }[] {
  if (!snapshot) return [];
  const ids: Array<{ id: string; color: string }> = [
    { id: 'listings_published', color: '#103D35' },
    { id: 'listings_sold', color: '#176B53' },
    { id: 'listings_pending', color: '#C4A16B' },
    { id: 'listings_rejected', color: '#B23A32' },
  ];
  return ids.map(({ id, color }) => {
    const m = snapshot.metrics.find((x) => x.id === id);
    const v = typeof m?.value === 'number' ? m.value : 0;
    return { label: m ? (isEn ? m.labelEn : m.labelAr) : id, value: v, color };
  });
}

function statusMeta(status: AdminMetricReading['status'], isEn: boolean) {
  if (status === 'available') return { label: isEn ? 'Verified' : 'متاح', cls: 'text-[var(--admin-pos)]' };
  if (status === 'zero') return { label: isEn ? 'Zero' : 'صفري', cls: 'text-[var(--color-muted)]' };
  if (status === 'partial') return { label: isEn ? 'Partial' : 'جزئي', cls: 'text-[var(--admin-warn)]' };
  return { label: isEn ? 'Unavailable' : 'غير متاح', cls: 'text-[var(--admin-neg)]' };
}

export function AdminAiCommandCenterSection({ isEn = false, onNotify, onOpenReports }: Props) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const [period, setPeriod] = useState<AdminPeriodPreset>('7d');
  const [compare, setCompare] = useState(false);
  const periodQuery: AdminPeriodQuery = useMemo(
    () => ({ preset: period, compare: compare ? 'previous_period' : undefined }),
    [period, compare]
  );
  const [snapshot, setSnapshot] = useState<AdminAnalyticsSnapshot | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<AdminAiConversationSummary[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [brief, setBrief] = useState<AdminExecutiveBrief | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const res = await api.adminAiAnalytics(periodQuery);
      setSnapshot(res.snapshot);
    } catch (e: unknown) {
      onNotify?.(e instanceof Error ? e.message : t('تعذر تحميل التحليلات', 'Failed to load analytics'));
    } finally {
      setLoadingAnalytics(false);
    }
  }, [periodQuery, onNotify]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.adminAiListConversations();
      setHistory(res.conversations);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const kpis = useMemo(() => kpiMetrics(snapshot), [snapshot]);
  const chartData = useMemo(() => chartRows(snapshot, isEn), [snapshot, isEn]);

  const sendMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || sending) return;
      setSending(true);
      if (!overrideText) setInput('');
      setLines((prev) => [...prev, { role: 'user', content: text }]);
      try {
        const res = await api.adminAiChat({
          message: text,
          locale: isEn ? 'en' : 'ar',
          conversationId,
          ...periodQuery,
        });
        if (res.conversationId) setConversationId(res.conversationId);
        setLines((prev) => [...prev, { role: 'assistant', content: res.reply }]);
        void loadHistory();
      } catch (e: unknown) {
        onNotify?.(e instanceof Error ? e.message : t('فشل الطلب', 'Request failed'));
      } finally {
        setSending(false);
      }
    },
    [input, sending, isEn, conversationId, periodQuery, onNotify, loadHistory]
  );

  const loadBrief = useCallback(async () => {
    setLoadingBrief(true);
    try {
      const res = await api.adminAiBrief(periodQuery);
      setBrief(res.brief);
    } catch (e: unknown) {
      onNotify?.(e instanceof Error ? e.message : t('تعذر إنشاء الملخص', 'Failed to load brief'));
    } finally {
      setLoadingBrief(false);
    }
  }, [onNotify, periodQuery]);

  const reopenConversation = useCallback(
    async (id: string) => {
      try {
        const res = await api.adminAiGetConversation(id);
        setConversationId(res.conversation.id);
        setLines(res.conversation.messages.map((m) => ({ role: m.role, content: m.content })));
      } catch (e: unknown) {
        onNotify?.(e instanceof Error ? e.message : t('تعذر فتح المحادثة', 'Failed to open conversation'));
      }
    },
    [onNotify]
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await api.adminAiDeleteConversation(id);
        if (conversationId === id) {
          setConversationId(null);
          setLines([]);
        }
        void loadHistory();
      } catch (e: unknown) {
        onNotify?.(e instanceof Error ? e.message : t('تعذر الحذف', 'Failed to delete'));
      }
    },
    [conversationId, loadHistory, onNotify]
  );

  const startFreshChat = useCallback(() => {
    setConversationId(null);
    setLines([]);
  }, []);

  return (
    <div className="space-y-4" data-testid="admin-ai-command-center">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--color-gold-soft)] border border-[var(--color-gold)]/40 text-[var(--color-gold-ink)]">
              <Sparkles size={13} aria-hidden="true" />
            </span>
            <h1 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[var(--color-ink)] leading-tight">
              {t('مركز الذكاء الإداري', 'AI Command Center')}
            </h1>
          </div>
          <p className="text-[11.5px] text-[var(--color-muted)] mt-0.5">
            {t(
              'مساحة تحليل تنفيذية لمراقبة السوق والعمولات والبلاغات اعتماداً على لقطات بيانات موثقة.',
              'Executive intelligence workspace powered by reconciled Riyadh analytics snapshots.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              data-testid="admin-ai-link-reports-center"
              className="h-8 px-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[12px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileText size={13} className="text-[var(--color-subtle)]" aria-hidden="true" />
              <span>{t('مركز التقارير الذكية', 'Reports Center')}</span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            disabled={loadingBrief}
            onClick={() => void loadBrief()}
            data-testid="admin-ai-brief-button"
            className="h-8 px-3.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-50 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {loadingBrief ? (
              <Loader2 className="animate-spin" size={13} aria-hidden="true" />
            ) : (
              <Sparkles size={13} aria-hidden="true" />
            )}
            <span>{t('توليد الملخص التنفيذي', 'Executive brief')}</span>
          </button>
        </div>
      </div>

      {/* Period Control Strip */}
      <div
        className="mirbah-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
        data-testid="admin-ai-period-selector"
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {PERIODS.map((p) => {
            const active = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                data-testid={`admin-ai-period-${p.id}`}
                className={`h-7 px-2.5 rounded-md text-[12px] whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--color-green)] text-white font-medium'
                    : 'text-[var(--color-muted)] hover:bg-[var(--color-cream)] hover:text-[var(--color-ink)] font-medium'
                }`}
              >
                {isEn ? p.en : p.ar}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12px]">
          <label
            className="inline-flex items-center gap-1.5 font-medium text-[var(--color-ink)] cursor-pointer select-none whitespace-nowrap"
            data-testid="admin-ai-compare-toggle"
          >
            <input
              type="checkbox"
              checked={compare}
              onChange={(e) => setCompare(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#103D35]"
            />
            <span>{t('مقارنة بالفترة السابقة', 'Compare prev.')}</span>
          </label>
          {snapshot && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-[var(--color-subtle)] tabular-nums whitespace-nowrap"
              data-testid="admin-ai-freshness"
            >
              <Clock size={12} aria-hidden="true" />
              {loadingAnalytics && <Loader2 className="animate-spin" size={11} aria-hidden="true" />}
              <span>
                {snapshot.periodLabelRiyadh.start} — {snapshot.periodLabelRiyadh.end}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Compact KPI Row + Listings Mix Bar Chart */}
      {snapshot && (
        <div className="space-y-3.5" data-testid="admin-ai-kpi-row">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
            {kpis.map((m) => {
              const st = statusMeta(m.status, isEn);
              return (
                <div
                  key={m.id}
                  data-testid={`admin-ai-kpi-${m.id}`}
                  className="mirbah-card px-3 py-2 flex flex-col justify-between gap-1 min-h-[72px]"
                >
                  <p className="text-[11px] font-medium text-[var(--color-muted)] leading-tight truncate">
                    {isEn ? m.labelEn : m.labelAr}
                  </p>
                  <p className="text-[18.5px] font-bold tracking-[-0.025em] text-[var(--color-ink)] tabular-nums leading-tight">
                    {m.value ?? '—'}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[10px] pt-1 border-t border-[var(--color-border)]">
                    <span className={`font-semibold ${st.cls}`}>{st.label}</span>
                    <span className="text-[var(--color-subtle)] truncate">
                      {isEn ? m.noteEn || m.domain : m.noteAr || m.domain}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <section className="mirbah-card p-4" data-testid="admin-ai-listings-chart">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
              <h2 className="text-[13px] font-semibold text-[var(--color-ink)]">
                {t('توزيع الإعلانات خلال الفترة المختارة', 'Listing volume breakdown')}
              </h2>
              <p className="text-[11px] text-[var(--color-subtle)] tabular-nums">
                {snapshot.reconciliation?.compareActive
                  ? t('المقارنة مع الفترة السابقة مفعّلة', 'Previous-period comparison active')
                  : t('توقيت الرياض (AST)', 'Asia/Riyadh timezone')}
              </p>
            </div>
            <div className="h-[168px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 16, bottom: 4 }}>
                  <CartesianGrid horizontal={false} stroke="var(--color-chart-grid)" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-chart-tick)', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={118}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-ink)', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                    {chartData.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Executive Brief Panel */}
      {brief && (
        <section
          className="mirbah-card p-5 space-y-4"
          data-testid="admin-ai-brief-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[var(--color-ink)]">
                {isEn ? brief.titleEn : brief.titleAr}
              </h2>
              <p className="text-[11.5px] text-[var(--color-subtle)] tabular-nums mt-0.5">
                {t('تاريخ اللقطة:', 'Snapshot date:')} {brief.riyadhDate} ·{' '}
                {t('مُثري بالتحليل التنفيذي', 'Executive synthesis')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(brief.sectionsV2?.length
              ? brief.sectionsV2
              : brief.sectionsAr.map((bodyAr, i) => ({
                  id: String(i),
                  titleAr: '',
                  titleEn: '',
                  bodyAr,
                  bodyEn: brief.sectionsEn[i] || '',
                }))
            ).map((s) => (
              <div
                key={s.id}
                className="rounded-md border border-[var(--color-border)] border-s-2 border-s-[var(--color-gold)] bg-[var(--color-canvas)] p-3 space-y-1"
              >
                <p className="text-[11.5px] font-semibold text-[var(--color-green)]">
                  {isEn ? s.titleEn : s.titleAr}
                </p>
                <p className="text-[12px] text-[var(--color-ink)] leading-relaxed">
                  {isEn ? s.bodyEn : s.bodyAr}
                </p>
              </div>
            ))}
          </div>

          {brief.comparison && (
            <p className="text-[12px] text-[var(--color-muted)] pt-2 border-t border-[var(--color-border)]">
              <strong className="text-[var(--color-ink)] font-semibold">
                {t('مقارنة الفترة:', 'Period comparison:')}{' '}
              </strong>
              {isEn ? brief.comparison.summaryEn : brief.comparison.summaryAr}
            </p>
          )}
        </section>
      )}

      {/* Interactive Analysis Console + History Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-4 items-stretch">
        <div className="mirbah-card flex flex-col min-h-[360px]">
          <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--color-ink)]">
              <MessageSquare size={14} className="text-[var(--color-gold-ink)]" aria-hidden="true" />
              <span>{t('محادثة التحليل الإداري', 'Analytical session')}</span>
            </div>
            <button
              type="button"
              onClick={startFreshChat}
              className="text-[11.5px] font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              {t('مسح المحادثة', 'Clear view')}
            </button>
          </div>

          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] souq-thin-scrollbar">
            {lines.length === 0 ? (
              <div className="h-full flex flex-col justify-center gap-4 py-6">
                <div className="space-y-1 text-center max-w-md mx-auto">
                  <p className="text-[13.5px] font-semibold text-[var(--color-ink)]">
                    {t('ابدأ سؤالاً تحليلياً عن أداء السوق', 'Ask a question about marketplace performance')}
                  </p>
                  <p className="text-[12px] text-[var(--color-muted)]">
                    {t(
                      'يمكنك الاستفسار عن العمولات (1%)، الإعلانات المعلقة، البلاغات، أو طلب مقارنة فترية.',
                      'Query 1% commissions, pending listings, open reports, or period-over-period comparisons.'
                    )}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-w-2xl mx-auto w-full">
                  {SUGGESTED_PROMPTS.map((prompt) => {
                    const txt = isEn ? prompt.en : prompt.ar;
                    return (
                      <button
                        key={txt}
                        type="button"
                        onClick={() => void sendMessage(txt)}
                        className="text-start rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] p-2.5 text-[11.5px] font-medium text-[var(--color-ink)] leading-snug cursor-pointer"
                      >
                        {txt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              lines.map((l, i) => (
                <div
                  key={`${i}-${l.role}`}
                  data-testid={l.role === 'assistant' ? 'admin-ai-structured-text' : undefined}
                  className={`rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                    l.role === 'user'
                      ? 'bg-[var(--color-green)] text-white ms-auto max-w-[82%]'
                      : 'bg-[var(--color-canvas)] border border-[var(--color-border)] text-[var(--color-ink)] me-auto max-w-[88%]'
                  }`}
                >
                  {l.content}
                </div>
              ))
            )}
          </div>

          <form
            className="p-3 border-t border-[var(--color-border)] flex gap-2 bg-[var(--color-surface)]"
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              data-testid="admin-ai-input"
              placeholder={t(
                'اسأل عن المراجعة، البلاغات، العمولات، أو أداء المناطق...',
                'Ask about moderation, reports, 1% commissions, or regions...'
              )}
              className="flex-1 h-9 px-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              data-testid="admin-ai-send"
              className="h-9 px-4 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-50 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {sending ? (
                <Loader2 className="animate-spin" size={14} aria-hidden="true" />
              ) : (
                <Send size={13} aria-hidden="true" />
              )}
              <span>{t('إرسال', 'Send')}</span>
            </button>
          </form>
        </div>

        {/* History Sidebar */}
        <aside className="mirbah-card p-3.5 flex flex-col" data-testid="admin-ai-history">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-[var(--color-border)]">
            <span className="text-[12.5px] font-semibold text-[var(--color-ink)]">
              {t('سجل المحادثات', 'History')}
            </span>
            <button
              type="button"
              onClick={startFreshChat}
              data-testid="admin-ai-new-chat"
              className="h-7 px-2 rounded-md border border-[var(--color-border)] hover:bg-[var(--color-cream)] text-[11px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={11} aria-hidden="true" />
              <span>{t('جديد', 'New')}</span>
            </button>
          </div>
          {history.length === 0 ? (
            <p className="py-8 text-center text-[11.5px] text-[var(--color-subtle)]">
              {t('لا توجد محادثات محفوظة.', 'No saved sessions yet.')}
            </p>
          ) : (
            <ul className="space-y-1 max-h-[340px] overflow-y-auto souq-thin-scrollbar flex-1">
              {history.map((h) => {
                const active = conversationId === h.id;
                return (
                  <li
                    key={h.id}
                    className={`flex items-center gap-1 rounded-md px-2 py-1.5 ${
                      active ? 'bg-[var(--color-cream)]' : 'hover:bg-[var(--color-canvas)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void reopenConversation(h.id)}
                      data-testid="admin-ai-reopen-conversation"
                      className="flex-1 text-start min-w-0 cursor-pointer"
                    >
                      <p className="text-[12px] font-medium text-[var(--color-ink)] truncate">
                        {h.title}
                      </p>
                      <p className="text-[10.5px] text-[var(--color-subtle)] tabular-nums">
                        {h.messageCount} {t('رسائل', 'messages')}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={t('حذف', 'Delete')}
                      onClick={() => void deleteConversation(h.id)}
                      className="p-1 text-[var(--color-subtle)] hover:text-[var(--admin-neg)] cursor-pointer shrink-0"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}