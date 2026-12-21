import { useCallback, useEffect, useState } from 'react';
import { Crown, Loader2, Save } from 'lucide-react';
import { api } from '../../lib/api';

type PlanRow = {
  id: string;
  nameAr: string;
  nameEn: string;
  monthlyPriceSar: number;
  annualPriceSar: number;
  recommended: boolean;
  archived: boolean;
  activeListingsLimit: number | null;
};

export function AdminSubscriptionPlansSection({
  isEn = false,
  onNotify,
}: {
  isEn?: boolean;
  onNotify?: (msg: string) => void;
}) {
  const t = useCallback((ar: string, en: string) => (isEn ? en : ar), [isEn]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.getAdminSubscriptionPlans();
      setPlans(res.plans as PlanRow[]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const savePlan = async (plan: PlanRow) => {
    setSavingId(plan.id);
    try {
      const res = await api.updateAdminSubscriptionPlan(plan as Record<string, unknown>);
      setPlans(res.plans as PlanRow[]);
      onNotify?.(t('تم حفظ الباقة', 'Plan saved'));
    } catch (err) {
      onNotify?.((err as Error).message);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-[var(--color-muted)] flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
        {t('جاري التحميل…', 'Loading…')}
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="admin-subscription-plans">
      <header>
        <h2 className="text-lg font-bold text-[var(--color-ink)] flex items-center gap-2">
          <Crown className="w-5 h-5 text-[var(--color-brand-gold,#C79A54)]" aria-hidden />
          {t('باقات الاشتراك', 'Subscription plans')}
        </h2>
        <p className="text-xs text-[var(--color-muted)] mt-1">
          {t(
            'مصدر السعر والحدود المعتمد — عرض CMS للتسويق فقط.',
            'Authoritative pricing & limits; CMS is presentation-only.'
          )}
        </p>
      </header>
      {error && (
        <p role="alert" className="text-sm text-[var(--admin-neg)]">
          {error}
        </p>
      )}
      <div className="mirbah-card overflow-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-[var(--color-cream)]">
            <tr>
              <th className="p-2 text-start">ID</th>
              <th className="p-2 text-start">{t('الاسم', 'Name')}</th>
              <th className="p-2 text-start">{t('شهري', 'Monthly')}</th>
              <th className="p-2 text-start">{t('سنوي', 'Annual')}</th>
              <th className="p-2 text-start">{t('حد الإعلانات', 'Listing cap')}</th>
              <th className="p-2 text-start">{t('موصى', 'Rec.')}</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-t border-[var(--color-border)]">
                <td className="p-2 font-mono text-xs">{p.id}</td>
                <td className="p-2">{isEn ? p.nameEn : p.nameAr}</td>
                <td className="p-2 tabular-nums">{p.monthlyPriceSar}</td>
                <td className="p-2 tabular-nums">{p.annualPriceSar}</td>
                <td className="p-2">{p.activeListingsLimit ?? '∞'}</td>
                <td className="p-2">{p.recommended ? '★' : '—'}</td>
                <td className="p-2">
                  <button
                    type="button"
                    disabled={savingId === p.id || p.archived}
                    onClick={() => void savePlan(p)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--color-brand-brown,#4E3B29)] text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Save size={14} aria-hidden />
                    {t('حفظ', 'Save')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}