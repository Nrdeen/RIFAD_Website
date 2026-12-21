import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { useI18n } from '../../../lib/i18n';

export function NewsletterCampaignsSection() {
  const { isEn } = useI18n();
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [subscribers, setSubscribers] = useState<Array<Record<string, unknown>>>([]);
  const [campaigns, setCampaigns] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [ov, subs, camps] = await Promise.all([
        api.getAdminNewsletterOverview(),
        api.getAdminNewsletterSubscribers({ limit: 50 }),
        api.getAdminNewsletterCampaigns(),
      ]);
      setOverview(ov.overview);
      setSubscribers(subs.subscribers);
      setCampaigns(camps.campaigns);
      setError('');
    } catch (err: unknown) {
      setError((err as Error)?.message || (isEn ? 'Failed to load' : 'تعذر التحميل'));
    }
  }, [isEn]);

  useEffect(() => {
    void load();
  }, [load]);

  const createDraft = async () => {
    const name = isEn ? `Campaign ${new Date().toLocaleDateString()}` : `حملة ${new Date().toLocaleDateString('ar-SA')}`;
    await api.createAdminNewsletterCampaign({
      name,
      subjectAr: 'تحديث من مرباح',
      subjectEn: 'Update from Mirbah',
      htmlAr: '<p dir="rtl">محتوى الحملة</p>',
      htmlEn: '<p>Campaign body</p>',
      textAr: 'محتوى الحملة',
      textEn: 'Campaign body',
    });
    await load();
  };

  return (
    <div className="space-y-6 p-4">
      <header>
        <h2 className="text-xl font-bold text-[#1A140D]">
          {isEn ? 'Newsletter & Campaigns' : 'النشرة البريدية والحملات'}
        </h2>
        <p className="text-sm text-[#5C442E] mt-1">
          {isEn ? 'Metrics from database only. Mock email transport in non-production.' : 'مقاييس من قاعدة البيانات فقط. نقل بريد وهمي خارج الإنتاج.'}
        </p>
      </header>
      {error && (
        <p role="alert" className="text-red-700 text-sm font-semibold">
          {error}
        </p>
      )}
      {overview && (
        <pre className="text-xs bg-[#F5EFE4] p-3 rounded-lg overflow-auto">{JSON.stringify(overview, null, 2)}</pre>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void createDraft()}
          className="px-4 py-2 rounded-lg bg-[#4E3B29] text-white text-sm font-bold"
        >
          {isEn ? 'New draft campaign' : 'مسودة حملة جديدة'}
        </button>
        <a
          className="px-4 py-2 rounded-lg border border-[#C79A54] text-sm font-bold"
          href="/api/v1/admin/newsletter/subscribers/export.csv"
        >
          {isEn ? 'Export CSV' : 'تصدير CSV'}
        </a>
      </div>
      <section>
        <h3 className="font-bold mb-2">{isEn ? 'Subscribers' : 'المشتركون'}</h3>
        <ul className="text-sm space-y-1 max-h-48 overflow-auto">
          {subscribers.map((s) => (
            <li key={String(s.email)}>
              {String(s.email)} — {String(s.status)}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-bold mb-2">{isEn ? 'Campaigns' : 'الحملات'}</h3>
        <ul className="text-sm space-y-2">
          {campaigns.map((c) => (
            <li key={String(c.id)} className="border border-[#E8DCC8] rounded-lg p-2">
              <strong>{String(c.name)}</strong> — {String(c.status)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}