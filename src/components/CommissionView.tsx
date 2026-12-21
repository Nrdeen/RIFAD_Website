import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgePercent,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Loader2,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type {
  CommissionEligibility,
  CommissionRecord,
  CommissionSettings,
} from '../lib/commission';
import {
  buildSellerFinancialSummary,
  calculateCommissionAmount,
  createDefaultCommissionSettings,
  formatIbanSpaced,
  getCommissionStatusMeta,
} from '../lib/commission';
import type { Listing, UploadedMedia, User } from '../types/marketplace';
import type { AuthMode, DashboardTab, PageView } from '../lib/router';
import { formatPriceSar } from '../lib/format';
import { copyTextWithFallback } from '../lib/share';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useCms } from '../lib/cms/context';
import { DynamicHeroBanner } from './DynamicHeroBanner';
import { ContextualHelpLink } from './help/ContextualHelpLink';
import { ReceiptUploader } from './ReceiptUploader';

interface CommissionViewProps {
  currentUser: User | null;
  commissionSettings?: CommissionSettings | null;
  commissionEligibility?: CommissionEligibility | null;
  myCommissionRecords?: CommissionRecord[];
  myListings?: Listing[];
  onNavigate: (
    page: PageView,
    options?: { authMode?: AuthMode; dashboardTab?: DashboardTab }
  ) => void;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const EXAMPLE_AMOUNTS = [1500, 5000, 15000, 30000];

function makeIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function CommissionView({
  currentUser,
  commissionSettings,
  commissionEligibility,
  myCommissionRecords = [],
  myListings = [],
  onNavigate,
  onRefreshData,
  onNotify,
}: CommissionViewProps) {
  const { isEn, bi } = useI18n();
  const { docs: cmsDocs, text: cmsText } = useCms();
  const commissionNotice = cmsDocs.pages.commissionNotice.enabled
    ? cmsText(cmsDocs.pages.commissionNotice.text)
    : '';
  const settings = useMemo(
    () => commissionSettings || createDefaultCommissionSettings(),
    [commissionSettings]
  );

  const [saleAmountInput, setSaleAmountInput] = useState<string>('1500');
  const [copiedIban, setCopiedIban] = useState(false);

  const pendingOrRejectedRecords = useMemo(
    () =>
      myCommissionRecords.filter(
        (r) => r.status === 'pending_payment' || r.status === 'rejected'
      ),
    [myCommissionRecords]
  );

  const sellerFinancialSummary = useMemo(
    () => buildSellerFinancialSummary(myCommissionRecords),
    [myCommissionRecords]
  );

  // Listings that have no full sale_commission record yet (including inactive/Sold/Expired historical listings)
  const declarableListings = useMemo(() => {
    const coveredListingIds = new Set(
      myCommissionRecords
        .filter((r) => r.kind === 'sale_commission' && r.listingId && !r.isPartialSale)
        .map((r) => r.listingId as string)
    );
    return myListings.filter((l) => !coveredListingIds.has(l.id));
  }, [myListings, myCommissionRecords]);

  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    pendingOrRejectedRecords[0]?.id || 'direct'
  );
  const [selectedListingId, setSelectedListingId] = useState<string>('');
  const [customTitleInput, setCustomTitleInput] = useState<string>('');
  const [declaredSaleAmountInput, setDeclaredSaleAmountInput] = useState<string>('');
  const [transferReference, setTransferReference] = useState('');
  const [payerName, setPayerName] = useState(currentUser?.name || '');
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [receiptMedia, setReceiptMedia] = useState<UploadedMedia | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const submitKeyRef = useRef<string>(makeIdempotencyKey('comm_pay'));

  useEffect(() => {
    if (currentUser?.name && !payerName) {
      setPayerName(currentUser.name);
    }
  }, [currentUser?.name, payerName]);

  useEffect(() => {
    if (pendingOrRejectedRecords.length > 0 && selectedRecordId === 'direct') {
      const first = pendingOrRejectedRecords[0];
      setSelectedRecordId(first.id);
      setTransferAmountInput(String(first.commissionAmountSar || ''));
    }
  }, [pendingOrRejectedRecords, selectedRecordId]);

  useEffect(() => {
    if (selectedRecordId !== 'direct') {
      const target = myCommissionRecords.find((r) => r.id === selectedRecordId);
      if (target) {
        setTransferAmountInput(String(target.commissionAmountSar || ''));
      }
    }
  }, [selectedRecordId, myCommissionRecords]);

  const parsedCalcAmount = Number(saleAmountInput);
  const baseCommissionSar =
    Number.isFinite(parsedCalcAmount) && parsedCalcAmount > 0
      ? calculateCommissionAmount(parsedCalcAmount, settings.commissionRatePercent)
      : 0;
  const effectiveCommissionSar = commissionEligibility?.isExempt ? 0 : baseCommissionSar;

  const selectedRecord = useMemo(
    () =>
      selectedRecordId !== 'direct'
        ? myCommissionRecords.find((r) => r.id === selectedRecordId) || null
        : null,
    [selectedRecordId, myCommissionRecords]
  );

  const handleCopyIban = async () => {
    if (!settings.iban) return;
    const ok = await copyTextWithFallback(settings.iban);
    if (ok) {
      setCopiedIban(true);
      onNotify?.(bi('تم نسخ رقم الآيبان بنجاح', 'IBAN copied to clipboard'));
      window.setTimeout(() => setCopiedIban(false), 2200);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || submitting) return;
    setSubmitError('');
    setSubmitSuccess('');

    const parsedAmount = Number(transferAmountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setSubmitError(
        bi(
          'يرجى إدخال مبلغ الحوالة الصحيح بالريال السعودي',
          'Please enter a valid transfer amount in SAR.'
        )
      );
      return;
    }
    if (
      selectedRecord &&
      selectedRecord.commissionAmountSar > 0 &&
      parsedAmount < selectedRecord.commissionAmountSar
    ) {
      setSubmitError(
        bi(
          `المبلغ المحول يجب ألا يقل عن العمولة المستحقة (${formatPriceSar(selectedRecord.commissionAmountSar)})`,
          `Transferred amount cannot be less than the due amount (${formatPriceSar(selectedRecord.commissionAmountSar)}).`
        )
      );
      return;
    }
    if (transferReference.trim().length < 2) {
      setSubmitError(
        bi(
          'يرجى إدخال رقم مرجع الحوالة (حرفان على الأقل)',
          'Please enter the bank transfer reference (at least 2 characters).'
        )
      );
      return;
    }
    if (payerName.trim().length < 2) {
      setSubmitError(
        bi(
          'يرجى إدخال اسم المحوّل (حرفان على الأقل)',
          'Please enter the sender account holder name (at least 2 characters).'
        )
      );
      return;
    }

    const parsedDeclaredSale = Number(declaredSaleAmountInput);
    setSubmitting(true);
    try {
      await api.submitCommissionPayment({
        ...(selectedRecordId !== 'direct'
          ? { recordId: selectedRecordId }
          : {
              ...(selectedListingId ? { listingId: selectedListingId } : {}),
              ...(customTitleInput.trim() ? { customTitle: customTitleInput.trim() } : {}),
              ...(Number.isFinite(parsedDeclaredSale) && parsedDeclaredSale > 0
                ? { saleAmountSar: parsedDeclaredSale }
                : {}),
            }),
        transferReference: transferReference.trim(),
        payerName: payerName.trim(),
        commissionAmountSar: parsedAmount,
        transferNote: transferNote.trim(),
        ...(receiptMedia ? { receiptMediaId: receiptMedia.id } : {}),
        idempotencyKey: submitKeyRef.current,
      });
      setTransferReference('');
      setTransferNote('');
      setCustomTitleInput('');
      setDeclaredSaleAmountInput('');
      setReceiptMedia(null);
      submitKeyRef.current = makeIdempotencyKey('comm_pay');
      setSubmitSuccess(
        bi(
          'تم إرسال نموذج تأكيد الحوالة بنجاح، وستتم مراجعته واعتماده من الإدارة.',
          'Transfer confirmation submitted successfully. It is now pending admin review.'
        )
      );
      onNotify?.(
        bi('تم استلام تأكيد الحوالة بنجاح', 'Transfer confirmation received successfully')
      );
      await onRefreshData?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setSubmitError(
        message || bi('تعذر إرسال نموذج تأكيد الحوالة', 'Unable to submit transfer confirmation.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[var(--color-canvas)] transition-colors">
      <DynamicHeroBanner
        pageKey="commission"
        variant="night-vault"
        eyebrow={bi(
          'النظام المعتمد في السوق السعودي — على البائع فقط بعد إتمام البيع',
          'Trusted Saudi Marketplace Policy — Seller Only After Sale Completion'
        )}
        title={bi('حساب وسداد', 'Platform Fee')}
        titleAccent={bi('رسوم المنصة', 'Calculator & Payment')}
        subHeadline={bi(
          `تعتمد منصة رِفاد عمولة ميسّرة (${settings.commissionRatePercent}%) بعد إتمام البيعة عن طريق الموقع فقط، وتُعد أمانة في ذمة البائع مع وضوح تام في الحساب البنكي الرسمي ورفع إيصال الحوالة.`,
          `RIFAD applies a transparent ${settings.commissionRatePercent}% commission only when a sale is completed via the marketplace, with verified official bank instructions and receipt review.`
        )}
        breadcrumbs={[
          { label: bi('الرئيسية', 'Home'), onClick: () => onNavigate('home') },
          { label: bi('حساب وسداد رسوم المنصة', 'Platform Fee Calculator & Payment') },
        ]}
        contextLabel={
          commissionEligibility?.isExempt
            ? bi('حسابك معفى حالياً (0%)', 'Your account is currently exempt (0%)')
            : bi(
                `النسبة القياسية: ${settings.commissionRatePercent}%`,
                `Standard rate: ${settings.commissionRatePercent}%`
              )
        }
        stats={[
          {
            label: bi('نسبة العمولة', 'Commission Rate'),
            value: `${settings.commissionRatePercent}%`,
            accent: true,
          },
          {
            label: bi('ميزة الإطلاق', 'Launch Promotion'),
            value: settings.promoEnabled
              ? bi(`أول ${settings.promoFreeDays} يوماً`, `First ${settings.promoFreeDays} days`)
              : bi('نسبة قياسية', 'Standard rate'),
          },
          {
            label: bi('تمييز الإعلان (اختياري)', 'Featured Ad (Optional)'),
            value: formatPriceSar(settings.featuredWeeklyPriceSar),
          },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ContextualHelpLink articleSlug="commission-after-sale" className="text-white/90" />
            {currentUser && commissionEligibility ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--color-border)]/45 bg-[var(--color-surface)] text-xs font-bold text-[var(--color-ink)] shadow-xs">
                <ShieldCheck
                  size={15}
                  className="text-[var(--color-green-ink)] dark:text-[#C79A54] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {commissionEligibility.isExempt
                    ? bi('حالة حسابك: معفى حالياً (0%)', 'Account status: Currently Exempt (0%)')
                    : bi(
                        `حالة حسابك: ${commissionEligibility.reasonLabel}`,
                        `Rate: ${settings.commissionRatePercent}% after completed marketplace sale`
                      )}
                </span>
              </div>
            ) : null}
          </div>
        }
        visual={
          <div className="flex flex-col justify-between h-full gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
              <span className="text-xs font-extrabold text-white">
                {bi('محاكي العمولة وصافي الربح', 'Commission & Net Proceeds Preview')}
              </span>
              <span className="text-[11px] font-bold text-[#E4D1AB] tabular-nums">
                {settings.commissionRatePercent}% {bi('من البيع', 'of sale')}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.06] border border-white/15 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#C79A54]/80 tabular-nums">
                <span>{bi('قيمة البيع المختارة', 'Selected Sale Amount')}</span>
                <span className="font-bold text-white">
                  {Number.isFinite(parsedCalcAmount) && parsedCalcAmount > 0
                    ? formatPriceSar(parsedCalcAmount)
                    : '—'}
                </span>
              </div>
              <input
                type="range"
                aria-label={bi('تحديد مبلغ البيع لحساب العمولة', 'Select sale amount for commission calculation')}
                min={500}
                max={50000}
                step={250}
                value={
                  Number.isFinite(parsedCalcAmount) && parsedCalcAmount >= 500
                    ? Math.min(50000, parsedCalcAmount)
                    : 1500
                }
                onChange={(e) => setSaleAmountInput(e.target.value)}
                className="w-full accent-[#C79A54] cursor-pointer"
              />
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15 tabular-nums">
                <div>
                  <span className="block text-[10px] text-[#E4D1AB]/80">
                    {bi('العمولة المستحقة', 'Commission Due')}
                  </span>
                  <span className="font-display text-lg font-extrabold text-[#E4D1AB]">
                    {formatPriceSar(effectiveCommissionSar)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#C79A54]/75">
                    {bi('صافي البائع', 'Seller Net')}
                  </span>
                  <span className="font-display text-lg font-extrabold text-white">
                    {Number.isFinite(parsedCalcAmount) && parsedCalcAmount > 0
                      ? formatPriceSar(Math.max(0, parsedCalcAmount - effectiveCommissionSar))
                      : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSaleAmountInput(String(amt))}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                    Number(saleAmountInput) === amt
                      ? 'bg-[#C79A54] text-[#1A140D] border-[#E4D1AB]'
                      : 'bg-white/[0.06] border-white/15 text-[#E4D1AB]/90 hover:border-[#E4D1AB]/60'
                  }`}
                >
                  {amt.toLocaleString('en-US')} {bi('ر.س', 'SAR')}
                </button>
              ))}
            </div>
          </div>
        }
        interactiveDock={
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[var(--color-muted)] font-semibold">
              {bi('انتقال سريع داخل صفحة السداد:', 'Quick jumps on this page:')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="#commission-bank-card"
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border)] hover:border-[var(--color-border)] text-[var(--color-ink)] font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Building2 size={13} aria-hidden="true" />
                <span>{bi('الحساب البنكي والآيبان', 'Official Bank & IBAN')}</span>
              </a>
              <a
                href="#commission-transfer-form"
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white font-extrabold inline-flex items-center gap-1.5 transition-colors"
              >
                <CreditCard size={13} aria-hidden="true" />
                <span>{bi('رفع تأكيد الحوالة', 'Submit Transfer Confirmation')}</span>
              </a>
              {currentUser && (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard', { dashboardTab: 'financials' })}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-green-ink)] text-[var(--color-green-ink)] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Wallet size={13} aria-hidden="true" />
                  <span>{bi('سجل مستحقاتي المالية', 'My Financials Dashboard')}</span>
                </button>
              )}
            </div>
          </div>
        }
      />

      {/* Main Content */}
      <section className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {commissionNotice && (
          <div
            role="note"
            data-testid="cms-commission-notice"
            className="rounded-2xl border border-[var(--color-gold)]/45 bg-[var(--color-cream)]/70 px-4 py-3 text-sm font-semibold leading-relaxed text-[var(--color-ink)]"
          >
            {commissionNotice}
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Calculator */}
          <div className="lg:col-span-6 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--color-border)]">
              <Calculator size={20} className="text-[var(--color-green-ink)]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                  {bi('حاسبة العمولة الفورية', 'Instant Commission Calculator')}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  {bi(
                    'احسب عمولة المنصة لأي صفقة بيع بالريال السعودي',
                    'Calculate the platform commission for any completed livestock sale in SAR'
                  )}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="commission-calc-amount"
                className="block text-xs font-bold text-[var(--color-ink)] mb-1.5"
              >
                {bi('سعر البيع الإجمالي (ر.س)', 'Total Sale Amount (SAR)')}
              </label>
              <input
                id="commission-calc-amount"
                type="number"
                min={0}
                step="any"
                value={saleAmountInput}
                onChange={(e) => setSaleAmountInput(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/40 text-base font-extrabold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {EXAMPLE_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSaleAmountInput(String(amt))}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                      Number(saleAmountInput) === amt
                        ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                        : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)] hover:bg-[var(--color-cream)]'
                    }`}
                  >
                    {formatPriceSar(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-[var(--color-muted)]">
                  {bi(
                    `العمولة القياسية (${settings.commissionRatePercent}%):`,
                    `Standard Commission (${settings.commissionRatePercent}%):`
                  )}
                </span>
                <span className="font-display text-xl font-extrabold text-[var(--color-green-ink)] tabular-nums">
                  {formatPriceSar(baseCommissionSar)}
                </span>
              </div>
              {commissionEligibility?.isExempt && (
                <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--color-green-ink)]">
                    {bi(
                      'المستحق عليك الآن (ضمن عرض الإطلاق):',
                      'Your effective fee now (Launch Promo):'
                    )}
                  </span>
                  <span className="font-extrabold text-[var(--color-green-ink)] tabular-nums">
                    {formatPriceSar(effectiveCommissionSar)}
                  </span>
                </div>
              )}
              {settings.promoEnabled && !currentUser && (
                <p className="pt-2 border-t border-[var(--color-border)] text-[11px] text-[var(--color-muted)]">
                  {bi(
                    `ميزة الإطلاق الترحيبية: أول ${settings.promoFreeListingsCount} بيعات أو أول ${settings.promoFreeDays} يوماً من التسجيل معفاة من العمولة.`,
                    `Launch promotion: First ${settings.promoFreeListingsCount} sales or first ${settings.promoFreeDays} days from registration are commission-free.`
                  )}
                </p>
              )}
            </div>

            {/* 3-Step Accountability & Payment Methods Explanation */}
            <div className="pt-2 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[var(--color-ink)]">
                {bi(
                  'كيف يضبط الموقع عملية العمولة وطرق السداد؟',
                  'How Commission & Bank Transfer Verification Works'
                )}
              </h3>
              <ul className="space-y-2 text-xs text-[var(--color-muted)] leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={15}
                    className="text-[var(--color-green-ink)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[var(--color-ink)]">
                      {bi('إقرار الأمانة:', 'Trust Pledge:')}
                    </strong>{' '}
                    {bi(
                      `يوافق البائع قبل نشر إعلانه على أن عمولة ${settings.commissionRatePercent}% أمانة في ذمته إذا تم البيع عن طريق المنصة.`,
                      `Before publishing, sellers accept that the ${settings.commissionRatePercent}% commission applies only if the sale closes through the marketplace.`
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={15}
                    className="text-[var(--color-green-ink)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[var(--color-ink)]">
                      {bi('عند إغلاق الإعلان أو البيع الجزئي:', 'Sale Declaration & Partial Sales:')}
                    </strong>{' '}
                    {bi(
                      'يسأل الموقع البائع «هل تم البيع عن طريق الموقع؟» ويدعم البيع الجزئي لجزء من القطيع، ويحسب الخادم العمولة تلقائياً.',
                      'When marking sold, the platform asks whether the sale happened via RIFAD, supports partial herd quantities, and calculates the exact commission server-side.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    size={15}
                    className="text-[var(--color-green-ink)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[var(--color-ink)]">
                      {bi('التحويل البنكي ومراجعة الإدارة:', 'Bank Transfer & Admin Verification:')}
                    </strong>{' '}
                    {bi(
                      'يحوّل البائع إلى الآيبان الرسمي أعلاه ويرفع مرجع الحوالة وإيصال التحويل، ولا يُعتمد السداد إلا بعد مطابقة الإدارة.',
                      'Sellers transfer to the official IBAN and upload the transfer reference/receipt. Payment status updates to Approved only after admin review.'
                    )}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bank Details & Transfer Confirmation Form */}
          <div className="lg:col-span-6 space-y-6">
            {/* Platform Bank Details */}
            <div
              id="commission-bank-card"
              className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--color-border)]">
                <Building2 size={20} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                    {bi('الحساب البنكي الرسمي للمنصة', 'Official Platform Bank Account')}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)]">
                    {bi(
                      'يُستخدم الآيبان لتحويل العمولة بعد البيع أو رسوم تمييز الإعلان',
                      'Use this verified IBAN to transfer sale commissions or featured listing fees'
                    )}
                  </p>
                </div>
              </div>

              {settings.iban ? (
                <div className="space-y-3 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--color-cream)]/60 border border-[var(--color-border)]">
                      <p className="text-[var(--color-muted)]">{bi('اسم البنك', 'Bank Name')}</p>
                      <p className="font-bold text-[var(--color-ink)] mt-0.5">
                        {settings.bankName || bi('سيُحدد من الإدارة', 'Configured by admin')}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--color-cream)]/60 border border-[var(--color-border)]">
                      <p className="text-[var(--color-muted)]">
                        {bi('اسم صاحب الحساب', 'Account Holder')}
                      </p>
                      <p className="font-bold text-[var(--color-ink)] mt-0.5">
                        {settings.accountHolderName || bi('إدارة منصة رِفاد', 'RIFAD Administration')}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        {bi('رقم الآيبان (IBAN)', 'IBAN Number')}
                      </p>
                      <p
                        dir="ltr"
                        className="font-mono text-sm font-extrabold text-[var(--color-ink)] tabular-nums mt-0.5"
                      >
                        {formatIbanSpaced(settings.iban)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyIban}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-green-ink)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedIban ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Copy size={14} aria-hidden="true" />
                      )}
                      <span>{copiedIban ? bi('تم النسخ', 'Copied') : bi('نسخ الآيبان', 'Copy IBAN')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--color-muted)] leading-relaxed p-3.5 rounded-xl bg-[var(--color-cream)]/50 border border-[var(--color-border)]">
                  {bi(
                    'لم تُضف بيانات الآيبان البنكي من مالك الموقع بعد. بمجرد إدخال الآيبان في لوحة الإدارة سيظهر هنا وفي نموذج تأكيد الحوالة تلقائياً.',
                    'Official bank IBAN details have not been configured by the site administrator yet. Once configured in the admin panel, they will appear here automatically.'
                  )}
                </p>
              )}
            </div>

            {/* Transfer Confirmation Form */}
            <div
              id="commission-transfer-form"
              className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--color-border)]">
                <CreditCard size={20} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                    {bi('نموذج تأكيد الحوالة البنكية', 'Bank Transfer Confirmation Form')}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)]">
                    {bi(
                      'بعد التحويل، أرسل بيانات الحوالة وإرفاق الإيصال لتأكيد سداد العمولة أو رسوم التمييز',
                      'After transferring, submit your reference and optional receipt for admin verification'
                    )}
                  </p>
                </div>
              </div>

              {!currentUser ? (
                <div className="space-y-3 py-2">
                  <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                    {bi(
                      'سجّل الدخول إلى حسابك لإرسال تأكيد الحوالة وربطه بإعلاناتك أو سجل المبيعات.',
                      'Sign in to your account to submit a transfer confirmation and link it to your listings.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('login', { authMode: 'login' })}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {bi('تسجيل الدخول لتأكيد الحوالة', 'Sign In to Confirm Transfer')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleTransferSubmit} className="space-y-3.5">
                  {submitError && (
                    <p
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
                    >
                      {submitError}
                    </p>
                  )}
                  {submitSuccess && (
                    <p
                      role="status"
                      className="p-3 rounded-xl bg-[var(--color-cream)] border border-[var(--color-green-ink)]/30 text-xs font-semibold text-[var(--color-green-ink)]"
                    >
                      {submitSuccess}
                    </p>
                  )}

                  {pendingOrRejectedRecords.length > 0 && (
                    <div>
                      <label
                        htmlFor="comm-page-record"
                        className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                      >
                        {bi('اختر العملية المستحقة', 'Select Pending Due Record')}
                      </label>
                      <select
                        id="comm-page-record"
                        value={selectedRecordId}
                        onChange={(e) => setSelectedRecordId(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                      >
                        {pendingOrRejectedRecords.map((rec) => {
                          const meta = getCommissionStatusMeta(rec.status, isEn ? 'en' : 'ar');
                          return (
                            <option key={rec.id} value={rec.id}>
                              {rec.listingTitle} — {formatPriceSar(rec.commissionAmountSar)} ({meta.label})
                            </option>
                          );
                        })}
                        <option value="direct">
                          {bi('سداد مباشر لحوالة عمولة عامة أو إعلان سابق', 'Direct payment for general or historical sale')}
                        </option>
                      </select>
                    </div>
                  )}

                  {selectedRecordId === 'direct' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/35">
                      {declarableListings.length > 0 && (
                        <div className="sm:col-span-2">
                          <label
                            htmlFor="comm-page-listing"
                            className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                          >
                            {bi('ربط بإعلان من إعلاناتي (اختياري)', 'Link to one of my listings (optional)')}
                          </label>
                          <select
                            id="comm-page-listing"
                            value={selectedListingId}
                            onChange={(e) => setSelectedListingId(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)]"
                          >
                            <option value="">
                              {bi('سداد عام بدون ربط بإعلان محدد', 'General payment without linking a listing')}
                            </option>
                            {declarableListings.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.title} ({l.status})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {!selectedListingId && (
                        <div>
                          <label
                            htmlFor="comm-page-custom-title"
                            className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                          >
                            {bi('وصف البيعة (اختياري)', 'Sale Description (optional)')}
                          </label>
                          <input
                            id="comm-page-custom-title"
                            type="text"
                            value={customTitleInput}
                            onChange={(e) => setCustomTitleInput(e.target.value)}
                            placeholder={bi('مثال: بيع 10 رؤوس نعيمي', 'e.g. Sale of 10 Naimi sheep')}
                            className="w-full h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)]"
                          />
                        </div>
                      )}
                      <div className={!selectedListingId ? '' : 'sm:col-span-2'}>
                        <label
                          htmlFor="comm-page-sale-amount"
                          className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                        >
                          {bi('قيمة البيع بالريال (يحسب العمولة تلقائياً)', 'Sale value in SAR (auto-computes fee)')}
                        </label>
                        <input
                          id="comm-page-sale-amount"
                          type="number"
                          min={0}
                          step="any"
                          value={declaredSaleAmountInput}
                          onChange={(e) => {
                            setDeclaredSaleAmountInput(e.target.value);
                            const v = Number(e.target.value);
                            if (Number.isFinite(v) && v > 0) {
                              const fee = calculateCommissionAmount(v, settings.commissionRatePercent);
                              if (fee > 0) setTransferAmountInput(String(fee));
                            }
                          }}
                          placeholder="15000"
                          className="w-full h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-bold text-[var(--color-ink)] tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="comm-page-ref"
                        className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                      >
                        {bi('رقم مرجع الحوالة', 'Transfer Reference Number')}
                      </label>
                      <input
                        id="comm-page-ref"
                        type="text"
                        value={transferReference}
                        onChange={(e) => setTransferReference(e.target.value)}
                        placeholder={bi('مثال: TRF-99124', 'e.g. TRF-99124')}
                        className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="comm-page-payer"
                        className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                      >
                        {bi('اسم المحوّل', 'Sender Account Name')}
                      </label>
                      <input
                        id="comm-page-payer"
                        type="text"
                        value={payerName}
                        onChange={(e) => setPayerName(e.target.value)}
                        placeholder={bi('اسم صاحب الحساب البنكي', 'Bank account holder name')}
                        className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="comm-page-amount"
                        className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                      >
                        {bi('مبلغ الحوالة (ريال سعودي)', 'Transferred Amount (SAR)')}
                      </label>
                      <input
                        id="comm-page-amount"
                        type="number"
                        min={1}
                        step="any"
                        required
                        value={transferAmountInput}
                        onChange={(e) => setTransferAmountInput(e.target.value)}
                        placeholder={String(Math.max(15, Math.round(baseCommissionSar) || 15))}
                        className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="comm-page-note"
                        className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                      >
                        {bi('ملاحظات إضافية (اختياري)', 'Additional Notes (Optional)')}
                      </label>
                      <input
                        id="comm-page-note"
                        type="text"
                        value={transferNote}
                        onChange={(e) => setTransferNote(e.target.value)}
                        placeholder={bi('البنك المحوّل منه أو رقم الإعلان...', 'Originating bank or listing note...')}
                        className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                      />
                    </div>
                  </div>

                  <ReceiptUploader
                    id="comm-page-receipt"
                    value={receiptMedia}
                    onChange={setReceiptMedia}
                    disabled={submitting}
                  />

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 size={16} aria-hidden="true" />
                    )}
                    <span>
                      {submitting
                        ? bi('جاري الإرسال...', 'Submitting...')
                        : bi('إرسال تأكيد الحوالة للمراجعة', 'Submit Transfer for Review')}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Authenticated Seller Commission Overview */}
        {currentUser && myCommissionRecords.length > 0 && (
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-2">
                <BadgePercent size={18} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--color-ink)]">
                    {bi(
                      `ملخص عملياتي المالية (${myCommissionRecords.length})`,
                      `My Financial & Commission Records (${myCommissionRecords.length})`
                    )}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)] tabular-nums">
                    {bi(
                      `مستحق: ${formatPriceSar(sellerFinancialSummary.outstandingSar)} · قيد المراجعة: ${formatPriceSar(sellerFinancialSummary.pendingReviewSar)} · معتمد: ${formatPriceSar(sellerFinancialSummary.paidSar)}`,
                      `Due: ${formatPriceSar(sellerFinancialSummary.outstandingSar)} · Under Review: ${formatPriceSar(sellerFinancialSummary.pendingReviewSar)} · Approved: ${formatPriceSar(sellerFinancialSummary.paidSar)}`
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dashboard', { dashboardTab: 'financials' })}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] hover:border-[var(--color-green-ink)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wallet size={14} aria-hidden="true" />
                <span>{bi('فتح إدارة المستحقات', 'Open Financials Tab')}</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--color-border)]">
              {myCommissionRecords.slice(0, 6).map((rec) => {
                const meta = getCommissionStatusMeta(rec.status, isEn ? 'en' : 'ar');
                return (
                  <div
                    key={rec.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[var(--color-ink)]">
                          {rec.listingTitle}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[var(--color-muted)] tabular-nums">
                        {bi('العمولة:', 'Fee:')} {formatPriceSar(rec.commissionAmountSar)}
                        {rec.transferReference ? ` · ${bi('المرجع:', 'Ref:')} ${rec.transferReference}` : ''}
                        {rec.reviewNote ? ` · ${rec.reviewNote}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {rec.receiptUrl && (
                        <a
                          href={rec.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-green-ink)] inline-flex items-center gap-1 hover:bg-[var(--color-cream)]"
                        >
                          <FileText size={12} aria-hidden="true" />
                          <span>{bi('الإيصال', 'Receipt')}</span>
                        </a>
                      )}
                      {(rec.status === 'pending_payment' || rec.status === 'rejected') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRecordId(rec.id);
                            setTransferAmountInput(String(rec.commissionAmountSar || ''));
                            document
                              .getElementById('commission-transfer-form')
                              ?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-[var(--color-green)] text-white text-[11px] font-bold cursor-pointer"
                        >
                          {rec.status === 'rejected'
                            ? bi('إعادة الإرسال', 'Resubmit')
                            : bi('تأكيد السداد', 'Confirm Payment')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
