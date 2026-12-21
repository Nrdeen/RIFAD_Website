import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Save,
  Search,
  Sparkles,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  type CommissionAdminSummary,
  type CommissionRecord,
  getCommissionStatusMeta,
  isValidSaudiIban,
  normalizeSaudiIban,
} from '../../lib/commission';
import { api } from '../../lib/api';
import { formatPriceSar, formatRelativeArabicTime } from '../../lib/format';
import { Modal } from '../Modal';
import { AdminKpiCard, AdminPaginationFooter } from './AdminShared';

interface AdminCommissionsSectionProps {
  summary: CommissionAdminSummary | null;
  records: CommissionRecord[];
  commTotal: number;
  commHasMore: boolean;
  loadingComm: boolean;
  loadingMoreComm: boolean;
  commError: string;
  commStatusFilter: string;
  commKindFilter: string;
  commSearch: string;
  isEn?: boolean;
  onStatusFilterChange: (val: string) => void;
  onKindFilterChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onLoadMore: () => void;

  rateInput: string;
  promoEnabledInput: boolean;
  promoDaysInput: string;
  promoCountInput: string;
  featuredPriceInput: string;
  bankNameInput: string;
  accountHolderInput: string;
  ibanInput: string;
  onRateChange: (val: string) => void;
  onPromoEnabledChange: (val: boolean) => void;
  onPromoDaysChange: (val: string) => void;
  onPromoCountChange: (val: string) => void;
  onFeaturedPriceChange: (val: string) => void;
  onBankNameChange: (val: string) => void;
  onAccountHolderChange: (val: string) => void;
  onIbanChange: (val: string) => void;

  onReloadCommissions: (offset?: number, append?: boolean, sync?: boolean) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export function AdminCommissionsSection({
  summary,
  records,
  commTotal,
  commHasMore,
  loadingComm,
  loadingMoreComm,
  commError,
  commStatusFilter,
  commKindFilter,
  commSearch,
  isEn = false,
  onStatusFilterChange,
  onKindFilterChange,
  onSearchChange,
  onLoadMore,
  rateInput,
  promoEnabledInput,
  promoDaysInput,
  promoCountInput,
  featuredPriceInput,
  bankNameInput,
  accountHolderInput,
  ibanInput,
  onRateChange,
  onPromoEnabledChange,
  onPromoDaysChange,
  onPromoCountChange,
  onFeaturedPriceChange,
  onBankNameChange,
  onAccountHolderChange,
  onIbanChange,
  onReloadCommissions,
  onRefreshData,
  onNotify,
}: AdminCommissionsSectionProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const locale = isEn ? 'en' : 'ar';

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [commBusyId, setCommBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CommissionRecord | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<CommissionRecord | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSettingsError('');

    const normalizedIban = normalizeSaudiIban(ibanInput);
    if (normalizedIban && !isValidSaudiIban(normalizedIban)) {
      setSettingsError(
        t(
          'صيغة رقم الآيبان السعودي غير صحيحة (يجب أن يبدأ بـ SA ويتكون من 24 خانة)',
          'Invalid Saudi IBAN format (must start with SA and contain 24 characters).'
        )
      );
      return;
    }

    setSavingSettings(true);
    try {
      await api.updateCommissionSettings({
        commissionRatePercent: Number(rateInput),
        promoEnabled: promoEnabledInput,
        promoFreeDays: Number(promoDaysInput),
        promoFreeListingsCount: Number(promoCountInput),
        featuredWeeklyPriceSar: Number(featuredPriceInput),
        bankName: bankNameInput.trim(),
        accountHolderName: accountHolderInput.trim(),
        iban: normalizedIban,
      });
      await onReloadCommissions(0, false, true);
      await onRefreshData?.();
      onNotify?.(t('تم تحديث إعدادات العمولة والحساب البنكي بنجاح', 'Commission and bank settings saved.'));
    } catch (err: any) {
      setSettingsError(err?.message || t('تعذر حفظ الإعدادات المالية', 'Failed to save financial settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleReviewTransfer = async (
    record: CommissionRecord,
    decision: 'approved' | 'rejected',
    note?: string
  ) => {
    setCommBusyId(record.id);
    try {
      await api.reviewCommissionRecord(record.id, decision, note);
      await onReloadCommissions(0, false, false);
      await onRefreshData?.();
      onNotify?.(
        decision === 'approved'
          ? t('تم اعتماد الحوالة البنكية وتحديث سجل البائع', 'Bank transfer approved.')
          : t('تم رفض الحوالة وإشعار البائع بالملاحظة', 'Bank transfer rejected with note.')
      );
      return true;
    } catch (err: any) {
      onNotify?.(err?.message || t('تعذر مراجعة الحوالة', 'Failed to review transfer.'));
      return false;
    } finally {
      setCommBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const trimmed = rejectNote.trim();
    if (trimmed.length < 3) {
      setRejectError(t('يرجى كتابة سبب واضح للرفض (3 أحرف على الأقل)', 'Please provide a rejection reason (min 3 characters).'));
      return;
    }
    setRejectError('');
    const ok = await handleReviewTransfer(rejectTarget, 'rejected', trimmed);
    if (ok) {
      setRejectTarget(null);
      setRejectNote('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
        <AdminKpiCard
          label={t('عمولات معتمدة إدارياً (1%)', 'Approved commissions (1%)')}
          value={formatPriceSar(summary?.totalApprovedSar ?? 0, locale)}
          icon={Wallet}
          iconTone="green"
          sourceLabel={t(
            `${summary?.totalPlatformSalesCount ?? 0} بيعة مسجلة · ليست تحصيلاً بنكياً فورياً`,
            `${summary?.totalPlatformSalesCount ?? 0} sales · manual bank confirmation separate`
          )}
        />
        <AdminKpiCard
          label={t('حوالات بانتظار المطابقة', 'Pending bank review')}
          value={formatPriceSar(summary?.totalPendingReviewSar ?? 0, locale)}
          icon={Clock}
          iconTone="warn"
          accentClass="text-[var(--color-gold-ink)]"
          sourceLabel={t(
            `${summary?.pendingReviewCount ?? 0} إيصال قيد التحقق البنكي`,
            `${summary?.pendingReviewCount ?? 0} receipts awaiting verification`
          )}
        />
        <AdminKpiCard
          label={t('مستحقات غير محصلة', 'Uncollected dues')}
          value={formatPriceSar(summary?.totalDueSar ?? 0, locale)}
          icon={Building2}
          iconTone="neutral"
          sourceLabel={t(
            `${summary?.pendingPaymentCount ?? 0} عملية بانتظار السداد`,
            `${summary?.pendingPaymentCount ?? 0} awaiting payment`
          )}
        />
        <AdminKpiCard
          label={t('طلبات تمييز الإعلانات', 'Featured requests')}
          value={summary?.featuredRequestsPendingCount ?? 0}
          icon={Sparkles}
          iconTone="gold"
          sourceLabel={t(
            `${summary?.totalExemptSalesCount ?? 0} عملية معفاة`,
            `${summary?.totalExemptSalesCount ?? 0} exempt sales`
          )}
        />
      </div>

      <form onSubmit={handleSaveSettings} className="mirbah-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <Building2 size={16} className="text-[var(--color-green)]" aria-hidden="true" />
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--color-ink)]">
                {t('إعدادات العمولة والحساب البنكي للمنصة', 'Commission rules & bank account')}
              </h3>
              <p className="text-[12px] text-[var(--color-muted)]">
                {t(
                  'يظهر الآيبان ونسبة العمولة (1%) للبائعين في حاسبة السداد وصفحة إتمام البيع',
                  'Displayed to sellers in the payout calculator and sale settlement view.'
                )}
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="h-8 px-3.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-50 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save size={13} aria-hidden="true" />
            <span>{savingSettings ? t('جاري الحفظ...', 'Saving...') : t('حفظ الإعدادات', 'Save settings')}</span>
          </button>
        </div>

        {settingsError && (
          <p className="p-2.5 rounded-md bg-[var(--admin-neg-bg)] border border-[var(--admin-neg)]/30 text-[12px] text-[var(--admin-neg)]">
            {settingsError}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('نسبة العمولة (%)', 'Commission rate (%)')}
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="25"
              value={rateInput}
              onChange={(e) => onRateChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('رسوم التمييز الأسبوعي (ر.س)', 'Weekly featured price (SAR)')}
            </label>
            <input
              type="number"
              min="0"
              value={featuredPriceInput}
              onChange={(e) => onFeaturedPriceChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('أيام العرض الترحيبي', 'Welcome promo days')}
            </label>
            <input
              type="number"
              min="0"
              value={promoDaysInput}
              onChange={(e) => onPromoDaysChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('عدد الإعلانات المعفاة', 'Free promo listings')}
            </label>
            <input
              type="number"
              min="0"
              value={promoCountInput}
              onChange={(e) => onPromoCountChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('اسم البنك', 'Bank name')}
            </label>
            <input
              type="text"
              value={bankNameInput}
              onChange={(e) => onBankNameChange(e.target.value)}
              placeholder={t('مصرف الراجحي', 'Al Rajhi Bank')}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('اسم صاحب الحساب', 'Account holder')}
            </label>
            <input
              type="text"
              value={accountHolderInput}
              onChange={(e) => onAccountHolderChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--color-muted)] mb-1">
              {t('رقم الآيبان السعودي (IBAN)', 'Saudi IBAN')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={ibanInput}
              onChange={(e) => onIbanChange(e.target.value)}
              placeholder="SA00 0000 0000 0000 0000 0000"
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-mono tabular-nums"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--color-muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={promoEnabledInput}
            onChange={(e) => onPromoEnabledChange(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#103D35]"
          />
          <span>{t('تفعيل باقة الإعفاء الترحيبي للمشتركين الجدد', 'Enable welcome fee exemption for new sellers')}</span>
        </label>
      </form>

      <div className="mirbah-card overflow-hidden">
        <div className="p-3.5 border-b border-[var(--color-border)] grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6 relative">
            <Search
              size={14}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={commSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t(
                'بحث باسم البائع، المرجع، رقم الحوالة، أو الإعلان...',
                'Search seller, reference, transfer ID, or listing...'
              )}
              className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={commStatusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
            >
              <option value="all">{t('كل حالات السداد', 'All statuses')}</option>
              <option value="pending_review">{t('بانتظار المطابقة', 'Pending review')}</option>
              <option value="pending_payment">{t('مستحقة', 'Pending payment')}</option>
              <option value="approved">{t('معتمدة', 'Approved')}</option>
              <option value="rejected">{t('مرفوضة', 'Rejected')}</option>
              <option value="exempt">{t('معفاة', 'Exempt')}</option>
              <option value="not_applicable">{t('بيع خارج المنصة', 'Off-platform')}</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={commKindFilter}
              onChange={(e) => onKindFilterChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
            >
              <option value="all">{t('كل الأنواع', 'All types')}</option>
              <option value="sale_commission">{t('عمولة بيع (1%)', 'Sale commission (1%)')}</option>
              <option value="featured_listing">{t('تمييز إعلان', 'Featured listing')}</option>
            </select>
          </div>
        </div>

        {commError && <p className="px-4 py-2 text-[12px] text-[var(--admin-neg)]">{commError}</p>}

        {loadingComm && records.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">{t('جاري التحميل...', 'Loading...')}</p>
        ) : records.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">{t('لا توجد حوالات مطابقة.', 'No matching commission records.')}</p>
        ) : (
          <div className="divide-y divide-[var(--color-border)] px-4">
            {records.map((rec) => {
              const meta = getCommissionStatusMeta(rec.status);
              const isPdfReceipt = rec.receiptMimeType === 'application/pdf';
              const amountMismatch =
                rec.transferAmountSar !== null &&
                rec.transferAmountSar !== undefined &&
                rec.commissionAmountSar > 0 &&
                Math.abs(rec.transferAmountSar - rec.commissionAmountSar) > 0.01;
              const statusTone =
                rec.status === 'approved'
                  ? 'text-[var(--admin-pos)]'
                  : rec.status === 'rejected'
                  ? 'text-[var(--admin-neg)]'
                  : rec.status === 'pending_review'
                  ? 'text-[var(--admin-warn)]'
                  : 'text-[var(--color-muted)]';

              return (
                <div
                  key={rec.id}
                  className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-semibold text-[var(--color-ink)]">{rec.listingTitle}</span>
                      <span className="text-[var(--color-border-strong)]">·</span>
                      <span className="font-semibold text-[var(--color-green)] tabular-nums">
                        {formatPriceSar(rec.commissionAmountSar, locale)}
                      </span>
                      <span className="text-[var(--color-border-strong)]">·</span>
                      <span className={`text-[12px] font-medium ${statusTone}`}>{meta.label}</span>
                    </div>
                    <p className="text-[11.5px] text-[var(--color-muted)] tabular-nums">
                      {t('البائع:', 'Seller:')} {rec.sellerName}
                      {rec.kind === 'sale_commission' && rec.saleAmountSar > 0
                        ? ` · ${t('قيمة البيع:', 'Sale:')} ${formatPriceSar(rec.saleAmountSar, locale)} (${rec.ratePercent}%)`
                        : ''}
                      {rec.transferReference ? ` · ${t('مرجع:', 'Ref:')} ${rec.transferReference}` : ''}
                      {' · '}
                      {formatRelativeArabicTime(rec.createdAt, locale)}
                    </p>
                    {amountMismatch && (
                      <p className="text-[11.5px] font-medium text-[var(--admin-warn)]">
                        {t(
                          `تنبيه: المبلغ المحوّل (${formatPriceSar(rec.transferAmountSar || 0, locale)}) يختلف عن العمولة المستحقة (${formatPriceSar(rec.commissionAmountSar, locale)}).`,
                          `Variance: Transferred ${formatPriceSar(rec.transferAmountSar || 0, locale)} vs expected ${formatPriceSar(rec.commissionAmountSar, locale)}.`
                        )}
                      </p>
                    )}
                    {rec.reviewNote && (
                      <p className="text-[11.5px] text-[var(--color-subtle)]">
                        {t('ملاحظة المراجعة:', 'Review note:')} {rec.reviewNote}
                      </p>
                    )}
                    {rec.receiptUrl && (
                      <button
                        type="button"
                        onClick={() => setReceiptPreview(rec)}
                        className="mt-1 h-7 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText size={12} aria-hidden="true" />
                        <span>
                          {isPdfReceipt
                            ? t('عرض إيصال PDF', 'View PDF receipt')
                            : t('معاينة صورة الإيصال', 'Preview receipt')}
                        </span>
                      </button>
                    )}
                  </div>

                  {rec.status === 'pending_review' && (
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={commBusyId === rec.id}
                        onClick={() => handleReviewTransfer(rec, 'approved')}
                        className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>{t('اعتماد', 'Approve')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={commBusyId === rec.id}
                        onClick={() => {
                          setRejectTarget(rec);
                          setRejectNote('');
                          setRejectError('');
                        }}
                        className="h-7 px-2.5 rounded-md border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] text-[var(--admin-neg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={12} aria-hidden="true" />
                        <span>{t('رفض', 'Reject')}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="px-4 pb-3.5">
          <AdminPaginationFooter
            shownCount={records.length}
            totalCount={commTotal}
            hasMore={commHasMore}
            loadingMore={loadingMoreComm}
            isEn={isEn}
            onLoadMore={onLoadMore}
            itemLabel={t('سجل مالي', 'records')}
          />
        </div>
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectError('');
        }}
        title={t('رفض مطابقة الحوالة البنكية', 'Reject bank transfer')}
        subtitle={rejectTarget?.listingTitle}
        size="md"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          {rejectError && (
            <p role="alert" className="p-2.5 rounded-md bg-[var(--admin-neg-bg)] border border-[var(--admin-neg)]/30 text-[12px] text-[var(--admin-neg)]">
              {rejectError}
            </p>
          )}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">
              {t('سبب الرفض للمستخدم', 'Rejection reason')}
            </label>
            <input
              type="text"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder={t('مثال: المبلغ المحول غير مطابق أو رقم المرجع غير ظاهر', 'e.g. Amount mismatch or unreadable receipt')}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRejectTarget(null);
                setRejectError('');
              }}
              className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
            >
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={commBusyId === rejectTarget?.id}
              className="h-9 px-4 rounded-md bg-[var(--admin-neg)] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
            >
              {t('تأكيد الرفض', 'Confirm reject')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(receiptPreview)}
        onClose={() => setReceiptPreview(null)}
        title={t('مراجعة مرفق إيصال الحوالة', 'Transfer receipt attachment')}
        subtitle={receiptPreview ? `${receiptPreview.listingTitle} — ${receiptPreview.sellerName}` : undefined}
        size="lg"
      >
        {receiptPreview?.receiptUrl && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--color-muted)]">
              <span>{receiptPreview.receiptOriginalName || t('مرفق الإيصال', 'Receipt')}</span>
              <a
                href={receiptPreview.receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--color-green)] hover:underline"
              >
                <span>{t('فتح في نافذة جديدة', 'Open in new tab')}</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
            {receiptPreview.receiptMimeType === 'application/pdf' ? (
              <iframe
                src={receiptPreview.receiptUrl}
                title={receiptPreview.receiptOriginalName || 'Receipt PDF'}
                className="w-full h-[460px] rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)]"
              />
            ) : (
              <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] p-2 flex justify-center">
                <img
                  src={receiptPreview.receiptUrl}
                  alt={receiptPreview.receiptOriginalName || 'Receipt'}
                  className="max-h-[480px] w-auto rounded object-contain"
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
