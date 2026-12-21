import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../../../../lib/api';
import { useI18n } from '../../../../lib/i18n';
import { Loader2 } from 'lucide-react';
import { newsletterBrand, templatePresets } from './brandConfig';
import { formatNewsletterAdminError } from './newsletterAdminErrors';
import { useNewsletterAdminData } from './useNewsletterAdminData';

type TabId = 'overview' | 'subscribers' | 'campaigns' | 'templates' | 'delivery' | 'settings';

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[#E8DCC8] bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-[#5C442E] uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-[#1A140D] mt-1 tabular-nums">{value}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-lg text-sm font-bold transition-colors ${
        active ? 'bg-[#4E3B29] text-white' : 'text-[#5C442E] hover:bg-[#F5EFE4]'
      }`}
    >
      {children}
    </button>
  );
}

export function NewsletterAdminSection() {
  const { isEn } = useI18n();
  const t = useCallback((ar: string, en: string) => (isEn ? en : ar), [isEn]);

  const [tab, setTab] = useState<TabId>('overview');
  const data = useNewsletterAdminData(isEn);

  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [consentEvents, setConsentEvents] = useState<Array<Record<string, unknown>>>([]);
  const [editor, setEditor] = useState({
    name: '',
    subjectAr: '',
    subjectEn: '',
    htmlAr: '',
    htmlEn: '',
    textAr: '',
    textEn: '',
  });
  const [scheduleAt, setScheduleAt] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  const [previewMobile, setPreviewMobile] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const selectedCampaign = useMemo(
    () => data.campaigns.find((c) => String(c.id) === data.selectedCampaignId) ?? null,
    [data.campaigns, data.selectedCampaignId]
  );

  useEffect(() => {
    if (!selectedCampaign) return;
    setEditor({
      name: String(selectedCampaign.name || ''),
      subjectAr: String(selectedCampaign.subjectAr || ''),
      subjectEn: String(selectedCampaign.subjectEn || ''),
      htmlAr: String(selectedCampaign.htmlAr || ''),
      htmlEn: String(selectedCampaign.htmlEn || ''),
      textAr: String(selectedCampaign.textAr || ''),
      textEn: String(selectedCampaign.textEn || ''),
    });
  }, [selectedCampaign]);

  const subs = (data.overview?.subscribers || {}) as Record<string, number>;
  const camps = (data.overview?.campaigns || {}) as Record<string, number>;
  const provider = (data.overview?.provider || {}) as Record<string, unknown>;

  const runAction = async (fn: () => Promise<void>) => {
    setActionMsg('');
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(formatNewsletterAdminError(err, isEn));
    }
  };

  const saveCampaign = () =>
    runAction(async () => {
      if (!data.selectedCampaignId) return;
      await api.updateAdminNewsletterCampaign(data.selectedCampaignId, editor);
      await data.reloadCampaigns();
      setActionMsg(t('تم حفظ المسودة', 'Draft saved'));
    });

  const nextVersion = selectedCampaign ? Number(selectedCampaign.sendConfirmedVersion || 0) + 1 : 1;

  const sendNow = () =>
    runAction(async () => {
      if (!data.selectedCampaignId || !confirmSend) return;
      const res = await api.sendAdminNewsletterCampaign(data.selectedCampaignId, {
        confirmed: true,
        version: nextVersion,
        recipientCount: data.activeCount,
      });
      setActionMsg(
        t(
          `إرسال (محاكاة): ناجح ${res.sent} · في الطابور ${res.queued ?? 0}`,
          `Send (mock): ok ${res.sent} · queued ${res.queued ?? 0}`
        )
      );
      await data.refreshAll();
    });

  const scheduleCampaign = () =>
    runAction(async () => {
      if (!data.selectedCampaignId || !confirmSend || !scheduleAt) return;
      await api.scheduleAdminNewsletterCampaign(data.selectedCampaignId, {
        confirmed: true,
        version: nextVersion,
        recipientCount: data.activeCount,
        scheduledAtRiyadh: scheduleAt,
      });
      setActionMsg(t('تمت الجدولة', 'Scheduled'));
      await data.refreshAll();
    });

  const cancelCampaign = () =>
    runAction(async () => {
      if (!data.selectedCampaignId) return;
      await api.cancelAdminNewsletterCampaign(data.selectedCampaignId);
      setActionMsg(t('أُلغيت الجدولة/الإرسال المعلّق', 'Pending schedule/send cancelled'));
      await data.refreshAll();
    });

  const createDraft = () =>
    runAction(async () => {
      const name = t(
        `حملة ${new Date().toLocaleDateString('ar-SA')}`,
        `Campaign ${new Date().toLocaleDateString()}`
      );
      const res = await api.createAdminNewsletterCampaign({
        name,
        subjectAr: editor.subjectAr || 'تحديث من مرباح',
        subjectEn: editor.subjectEn || 'Update from Mirbah',
        htmlAr: editor.htmlAr || '<p dir="rtl">محتوى الحملة</p>',
        htmlEn: editor.htmlEn || '<p>Campaign body</p>',
        textAr: editor.textAr || 'محتوى',
        textEn: editor.textEn || 'Body',
      });
      data.setSelectedCampaignId(String(res.campaign.id));
      await data.reloadCampaigns();
    });

  const applyTemplate = (preset: (typeof templatePresets)[number]) =>
    runAction(async () => {
      const name = isEn ? preset.nameEn : preset.nameAr;
      await api.saveAdminNewsletterTemplate({
        name,
        locale: isEn ? 'en' : 'ar',
        subject: isEn ? preset.subjectEn : preset.subjectAr,
        htmlBody: isEn ? preset.htmlEn : preset.htmlAr,
        textBody: isEn ? 'Body' : 'نص',
        direction: isEn ? 'ltr' : 'rtl',
      });
      await data.reloadTemplates();
    });

  const loadConsent = (email: string) =>
    runAction(async () => {
      setSelectedEmail(email);
      const res = await api.getAdminNewsletterConsent(email);
      setConsentEvents(res.events);
    });

  const previewHtml = isEn ? editor.htmlEn : editor.htmlAr;
  return (
    <div className="space-y-4" data-testid="newsletter-admin">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#E8DCC8] pb-3">
        <div>
          <h1 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[#1A140D] leading-tight">
            {t('النشرة البريدية والحملات', 'Newsletter & campaigns')}
          </h1>
          <p className="text-[11.5px] text-[#5C442E] mt-0.5">
            {t(
              'بيانات حية من واجهات API — التسليم محاكى في التطوير (لا إرسال حقيقي).',
              'Live API data — mock delivery in dev (no real sends).'
            )}
            {provider.mock === true || provider.provider === 'mock'
              ? ` · ${t('وضع المحاكاة', 'Mock mode')}`
              : provider.provider
                ? ` · ${String(provider.provider)}`
                : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void data.refreshAll()}
          disabled={data.refreshing}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#C79A54] bg-[#F5EFE4] text-sm font-bold text-[#4E3B29] disabled:opacity-60"
        >
          {data.refreshing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
          {t('تحديث', 'Refresh')}
        </button>
      </div>

      <nav className="flex flex-wrap gap-2" role="tablist" aria-label={t('أقسام النشرة', 'Newsletter sections')}>
        {(
          [
            ['overview', t('نظرة عامة', 'Overview')],
            ['subscribers', t('المشتركون', 'Subscribers')],
            ['campaigns', t('الحملات', 'Campaigns')],
            ['templates', t('القوالب', 'Templates')],
            ['delivery', t('سجل التسليم', 'Delivery')],
            ['settings', t('الإعدادات', 'Settings')],
          ] as const
        ).map(([id, label]) => (
          <TabButton key={id} active={tab === id} onClick={() => setTab(id)}>
            {label}
          </TabButton>
        ))}
      </nav>

      {(data.error || actionError) && (
        <div role="alert" className="text-red-800 text-sm font-semibold rounded-lg bg-red-50 border border-red-200 p-3 flex flex-wrap items-center justify-between gap-2">
          <span>{data.error || actionError}</span>
          <button
            type="button"
            className="px-3 py-1 rounded-lg border border-red-300 bg-white text-xs font-bold"
            onClick={() => void data.refreshAll()}
          >
            {t('إعادة المحاولة', 'Retry')}
          </button>
        </div>
      )}

      {data.initialLoading && !data.overview && (
        <p className="text-sm text-[#5C442E] flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          {t('جاري التحميل…', 'Loading…')}
        </p>
      )}

      {tab === 'overview' && data.overview && (
        <div
          className={`grid grid-cols-2 md:grid-cols-4 gap-3 transition-opacity ${data.refreshing ? 'opacity-80' : 'opacity-100'}`}
        >
          <StatCard label={t('نشط', 'Active')} value={subs.active ?? 0} />
          <StatCard label={t('معلّق', 'Pending')} value={subs.pending ?? 0} />
          <StatCard label={t('ملغى الاشتراك', 'Unsubscribed')} value={subs.unsubscribed ?? 0} />
          <StatCard label={t('مسودات حملات', 'Draft campaigns')} value={camps.draft ?? 0} />
          <StatCard label={t('مجدولة', 'Scheduled')} value={camps.scheduled ?? 0} />
          <StatCard label={t('مُرسلة', 'Sent')} value={camps.sent ?? 0} />
          <StatCard label={t('مستلمون مؤهلون', 'Eligible active')} value={data.activeCount} />
          <StatCard
            label={t('المزود', 'Provider')}
            value={String(provider.provider || t('محاكاة', 'mock'))}
          />
        </div>
      )}

      {tab === 'subscribers' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              className="border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm min-w-[12rem] bg-white"
              placeholder={t('بحث بريد…', 'Search email…')}
              value={data.subQ}
              onChange={(e) => {
                data.setSubOffset(0);
                data.setSubQ(e.target.value);
              }}
            />
            <select
              className="border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm bg-white"
              value={data.subStatus}
              onChange={(e) => {
                data.setSubOffset(0);
                data.setSubStatus(e.target.value);
              }}
            >
              <option value="all">{t('الكل', 'All')}</option>
              <option value="active">{t('نشط', 'Active')}</option>
              <option value="pending">{t('معلّق', 'Pending')}</option>
              <option value="unsubscribed">{t('ملغى', 'Unsubscribed')}</option>
              <option value="suppressed">{t('مكبوت', 'Suppressed')}</option>
            </select>
            <a
              className="px-3 py-2 rounded-lg border border-[#C79A54] text-sm font-bold text-[#4E3B29]"
              href="/api/v1/admin/newsletter/subscribers/export.csv"
            >
              CSV
            </a>
            <a
              className="px-3 py-2 rounded-lg border border-[#C79A54] text-sm font-bold text-[#4E3B29]"
              href="/api/v1/admin/newsletter/subscribers/export.xlsx"
            >
              XLSX
            </a>
          </div>
          <p className="text-xs text-[#5C442E]">
            {t('الإجمالي', 'Total')}: {data.subTotal}
          </p>
          <ul className="divide-y border border-[#E8DCC8] rounded-xl bg-white max-h-64 overflow-auto">
            {data.subscribers.length === 0 && (
              <li className="p-4 text-sm text-[#5C442E]">{t('لا نتائج', 'No results')}</li>
            )}
            {data.subscribers.map((s) => (
              <li key={String(s.email)}>
                <button
                  type="button"
                  className="w-full text-start px-4 py-2 text-sm hover:bg-[#F5EFE4]"
                  onClick={() => void loadConsent(String(s.email))}
                >
                  <strong>{String(s.email)}</strong> — {String(s.status)}
                  <span className="block text-xs text-[#5C442E]">
                    {String(s.subscribedAt || '')} · {String(s.policyVersion || '')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={data.subOffset <= 0}
              className="px-3 py-1 rounded border border-[#E8DCC8] text-sm disabled:opacity-40"
              onClick={() => data.setSubOffset(Math.max(0, data.subOffset - 25))}
            >
              {t('السابق', 'Prev')}
            </button>
            <button
              type="button"
              disabled={data.subOffset + 25 >= data.subTotal}
              className="px-3 py-1 rounded border border-[#E8DCC8] text-sm disabled:opacity-40"
              onClick={() => data.setSubOffset(data.subOffset + 25)}
            >
              {t('التالي', 'Next')}
            </button>
          </div>
          {selectedEmail && (
            <section className="border border-[#E8DCC8] rounded-xl p-3 bg-[#F5EFE4]">
              <h4 className="font-bold text-sm mb-2">
                {t('سجل الموافقة', 'Consent history')}: {selectedEmail}
              </h4>
              <ul className="text-xs space-y-1 max-h-40 overflow-auto">
                {consentEvents.map((e) => (
                  <li key={String(e.id)}>
                    {String(e.action)} · {String(e.recordedAt)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void createDraft()}
                className="px-3 py-2 rounded-lg bg-[#4E3B29] text-white text-sm font-bold"
              >
                {t('مسودة جديدة', 'New draft')}
              </button>
            </div>
            <ul className="border border-[#E8DCC8] rounded-xl divide-y max-h-40 overflow-auto bg-white">
              {data.campaigns.map((c) => (
                <li key={String(c.id)}>
                  <button
                    type="button"
                    className={`w-full text-start px-3 py-2 text-sm ${data.selectedCampaignId === String(c.id) ? 'bg-[#F5EFE4] font-bold' : ''}`}
                    onClick={() => data.setSelectedCampaignId(String(c.id))}
                  >
                    {String(c.name)} <span className="text-[#5C442E]">({String(c.status)})</span>
                  </button>
                </li>
              ))}
            </ul>
            {data.selectedCampaignId && (
              <>
                <label className="block text-xs font-bold">{t('اسم الحملة', 'Campaign name')}</label>
                <input
                  className="w-full border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm bg-white"
                  value={editor.name}
                  onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                />
                <label className="block text-xs font-bold">{t('الموضوع (ع)', 'Subject AR')}</label>
                <input
                  className="w-full border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm bg-white"
                  dir="rtl"
                  value={editor.subjectAr}
                  onChange={(e) => setEditor({ ...editor, subjectAr: e.target.value })}
                />
                <label className="block text-xs font-bold">{t('الموضوع (E)', 'Subject EN')}</label>
                <input
                  className="w-full border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm bg-white"
                  value={editor.subjectEn}
                  onChange={(e) => setEditor({ ...editor, subjectEn: e.target.value })}
                />
                <label className="block text-xs font-bold">{t('HTML (ع)', 'HTML AR')}</label>
                <textarea
                  className="w-full border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm min-h-[100px] font-mono bg-white"
                  dir="rtl"
                  value={editor.htmlAr}
                  onChange={(e) => setEditor({ ...editor, htmlAr: e.target.value })}
                />
                <label className="block text-xs font-bold">{t('HTML (E)', 'HTML EN')}</label>
                <textarea
                  className="w-full border border-[#E8DCC8] rounded-lg px-3 py-2 text-sm min-h-[100px] font-mono bg-white"
                  value={editor.htmlEn}
                  onChange={(e) => setEditor({ ...editor, htmlEn: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => void saveCampaign()}
                  className="px-4 py-2 rounded-lg border border-[#C79A54] font-bold text-sm text-[#4E3B29]"
                >
                  {t('حفظ المسودة', 'Save draft')}
                </button>
                <p className="text-xs text-[#5C442E]">
                  {t('مستلمون مؤهلون', 'Eligible recipients')}: {data.activeCount} · {t('تأكيد إصدار', 'Confirm version')}:{' '}
                  {nextVersion}
                </p>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={confirmSend} onChange={(e) => setConfirmSend(e.target.checked)} />
                  {t('أؤكد الإرسال/الجدولة (محاكاة)', 'I confirm send/schedule (mock)')}
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!confirmSend}
                    onClick={() => void sendNow()}
                    className="px-3 py-2 rounded-lg bg-[#4E3B29] text-white text-sm font-bold disabled:opacity-40"
                  >
                    {t('إرسال الآن', 'Send now')}
                  </button>
                  <input
                    type="datetime-local"
                    className="border border-[#E8DCC8] rounded-lg px-2 py-1 text-sm bg-white"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={!confirmSend || !scheduleAt}
                    onClick={() => void scheduleCampaign()}
                    className="px-3 py-2 rounded-lg border border-[#C79A54] text-sm font-bold disabled:opacity-40"
                  >
                    {t('جدولة (الرياض)', 'Schedule Riyadh')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void cancelCampaign()}
                    className="px-3 py-2 rounded-lg border border-red-300 text-red-800 text-sm font-bold"
                  >
                    {t('إلغاء المعلّق', 'Cancel pending')}
                  </button>
                </div>
                {actionMsg && <p className="text-sm text-green-800">{actionMsg}</p>}
              </>
            )}
          </div>
          <div>
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                className={`text-xs font-bold px-2 py-1 rounded ${!previewMobile ? 'bg-[#4E3B29] text-white' : 'border border-[#E8DCC8]'}`}
                onClick={() => setPreviewMobile(false)}
              >
                {t('سطح المكتب', 'Desktop')}
              </button>
              <button
                type="button"
                className={`text-xs font-bold px-2 py-1 rounded ${previewMobile ? 'bg-[#4E3B29] text-white' : 'border border-[#E8DCC8]'}`}
                onClick={() => setPreviewMobile(true)}
              >
                {t('جوال', 'Mobile')}
              </button>
            </div>
            <iframe
              title="preview"
              sandbox=""
              className={`border border-[#E8DCC8] rounded-xl bg-white w-full ${previewMobile ? 'max-w-[390px]' : ''}`}
              style={{ minHeight: 280 }}
              srcDoc={`<div style="font-family:system-ui;padding:16px;border-top:4px solid ${newsletterBrand.accent}"><strong>${isEn ? newsletterBrand.nameEn : newsletterBrand.nameAr}</strong>${previewHtml}</div>`}
            />
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {templatePresets.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => void applyTemplate(p)}
                className="px-3 py-2 rounded-lg border border-[#C79A54] text-sm font-bold text-[#4E3B29]"
              >
                {isEn ? p.nameEn : p.nameAr}
              </button>
            ))}
          </div>
          <ul className="border border-[#E8DCC8] rounded-xl divide-y bg-white">
            {data.templates.length === 0 && <li className="p-4 text-sm">{t('لا قوالب محفوظة', 'No saved templates')}</li>}
            {data.templates.map((tpl) => (
              <li key={String(tpl.id)} className="p-3 text-sm">
                <strong>{String(tpl.name)}</strong> ({String(tpl.locale)}) — {String(tpl.subject)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'delivery' && (
        <div className="border border-[#E8DCC8] rounded-xl overflow-auto max-h-96 bg-white">
          <table className="w-full min-w-[520px] text-sm text-[#1A140D]">
            <thead className="bg-[#F5EFE4] text-[#5C442E]">
              <tr>
                <th className="text-start p-2.5">{t('البريد', 'Email')}</th>
                <th className="text-start p-2.5">{t('الحالة', 'Status')}</th>
                <th className="text-start p-2.5">{t('الحملة', 'Campaign')}</th>
                <th className="text-start p-2.5">{t('الوقت', 'Time')}</th>
              </tr>
            </thead>
            <tbody>
              {data.deliveries.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-[#5C442E]">
                    {t('لا محاولات تسليم بعد', 'No delivery attempts yet')}
                  </td>
                </tr>
              )}
              {data.deliveries.map((d) => (
                <tr key={String(d.id)} className="border-t border-[#E8DCC8]">
                  <td className="p-2.5">{String(d.email)}</td>
                  <td className="p-2.5">{String(d.status)}</td>
                  <td className="p-2.5 font-mono text-xs">{String(d.campaignId)}</td>
                  <td className="p-2.5 text-xs">{String(d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && data.overview && (
        <div className="space-y-3 text-sm max-w-xl rounded-xl border border-[#E8DCC8] bg-white p-4">
          <p>
            <strong>{t('جاهزية المزود', 'Provider readiness')}:</strong>{' '}
            {provider.provider ? String(provider.provider) : t('محاكاة / غير مُعدّ', 'Mock / not configured')}
          </p>
          <p>
            <strong>{t('العامل الخلفي', 'Worker')}:</strong>{' '}
            {data.overview.workerEnabled ? t('مُفعّل', 'Enabled') : t('معطّل (افتراضي)', 'Disabled (default)')}
          </p>
          <p>
            <strong>{t('تعطيل طارئ', 'Emergency disable')}:</strong> NEWSLETTER_EMERGENCY_DISABLE / MARKETING_EMAIL_EMERGENCY_STOP
          </p>
          <p className="text-[#5C442E]">
            {t(
              'تفعيل الإنتاج يتطلب مزود ESP حقيقي — غير متاح في هذا البيء؛ لا يُعرض التسليم كإرسال حقيقي.',
              'Production needs a real ESP — BLOCKED here; delivery is not shown as real sends.'
            )}
          </p>
        </div>
      )}
    </div>
  );
}