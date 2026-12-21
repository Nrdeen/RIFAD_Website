import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgePercent,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type {
  CommissionEligibility,
  CommissionRecord,
  CommissionSettings,
} from '../lib/commission';
import {
  calculateCommissionAmount,
  createDefaultCommissionSettings,
  formatIbanSpaced,
} from '../lib/commission';
import type { Listing, UploadedMedia } from '../types/marketplace';
import { formatPriceSar } from '../lib/format';
import { copyTextWithFallback } from '../lib/share';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Modal } from './Modal';
import { ReceiptUploader } from './ReceiptUploader';

interface MarkSoldModalProps {
  open: boolean;
  onClose: () => void;
  listing: Listing | null;
  commissionSettings?: CommissionSettings | null;
  commissionEligibility?: CommissionEligibility | null;
  onSoldComplete?: (result: {
    listing: Listing;
    commissionRecord: CommissionRecord;
    eligibility: CommissionEligibility;
  }) => Promise<void> | void;
  onTransferSubmitted?: (record: CommissionRecord) => Promise<void> | void;
  onNotify?: (message: string) => void;
}

function makeIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function MarkSoldModal({
  open,
  onClose,
  listing,
  commissionSettings,
  commissionEligibility,
  onSoldComplete,
  onTransferSubmitted,
  onNotify,
}: MarkSoldModalProps) {
  const { bi } = useI18n();
  const settings = useMemo(
    () => commissionSettings || createDefaultCommissionSettings(),
    [commissionSettings]
  );

  const [step, setStep] = useState<'question' | 'transfer'>('question');
  const [soldViaPlatform, setSoldViaPlatform] = useState<boolean>(true);
  const [soldQuantityInput, setSoldQuantityInput] = useState<number>(1);
  const [saleAmountInput, setSaleAmountInput] = useState<string>('');
  const [saleAmountTouched, setSaleAmountTouched] = useState(false);
  const [submittingSold, setSubmittingSold] = useState(false);
  const [soldError, setSoldError] = useState('');

  const [createdRecord, setCreatedRecord] = useState<CommissionRecord | null>(null);
  const [transferReference, setTransferReference] = useState('');
  const [payerName, setPayerName] = useState('');
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [receiptMedia, setReceiptMedia] = useState<UploadedMedia | null>(null);
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [copiedIban, setCopiedIban] = useState(false);

  const soldKeyRef = useRef<string>(makeIdempotencyKey('sold'));
  const transferKeyRef = useRef<string>(makeIdempotencyKey('trf'));

  const totalListingHeads = Math.max(1, Math.trunc(Number(listing?.quantity || 1)));
  const isPartialSale = totalListingHeads > 1 && soldQuantityInput < totalListingHeads;
  const remainingHeads = Math.max(0, totalListingHeads - soldQuantityInput);

  useEffect(() => {
    if (!open || !listing) return;
    const qty = Math.max(1, Math.trunc(Number(listing.quantity || 1)));
    const defaultTotal = Math.max(1, Math.round(Number(listing.priceAmount || 0) * qty));
    setStep('question');
    setSoldViaPlatform(true);
    setSoldQuantityInput(qty);
    setSaleAmountInput(String(defaultTotal));
    setSaleAmountTouched(false);
    setSubmittingSold(false);
    setSoldError('');
    setCreatedRecord(null);
    setTransferReference('');
    setPayerName('');
    setTransferAmountInput('');
    setTransferNote('');
    setReceiptMedia(null);
    setSubmittingTransfer(false);
    setTransferError('');
    setCopiedIban(false);
    soldKeyRef.current = makeIdempotencyKey('sold');
    transferKeyRef.current = makeIdempotencyKey('trf');
  }, [open, listing]);

  const handleQuantityChange = (nextQtyRaw: number) => {
    if (!listing) return;
    const clamped = Math.min(totalListingHeads, Math.max(1, Math.trunc(nextQtyRaw) || 1));
    setSoldQuantityInput(clamped);
    if (!saleAmountTouched) {
      const perHead = Math.max(0, Number(listing.priceAmount || 0));
      if (perHead > 0) {
        setSaleAmountInput(String(Math.round(perHead * clamped)));
      }
    }
  };

  const parsedSaleAmount = Number(saleAmountInput);
  const isExempt = Boolean(commissionEligibility?.isExempt);
  const effectiveRate = isExempt ? 0 : settings.commissionRatePercent;
  const previewCommissionSar =
    soldViaPlatform && Number.isFinite(parsedSaleAmount) && parsedSaleAmount > 0
      ? calculateCommissionAmount(parsedSaleAmount, effectiveRate)
      : 0;

  const handleConfirmMarkSold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing || submittingSold) return;
    setSoldError('');

    if (soldViaPlatform && (!Number.isFinite(parsedSaleAmount) || parsedSaleAmount <= 0)) {
      setSoldError(
        bi(
          'يرجى إدخال مبلغ البيع الفعلي بالريال السعودي (أكبر من صفر)',
          'Please enter the actual final sale amount in SAR (greater than 0).'
        )
      );
      return;
    }

    setSubmittingSold(true);
    try {
      const res = await api.markListingSold(listing.id, {
        soldViaPlatform,
        ...(totalListingHeads > 1 ? { soldQuantity: soldQuantityInput } : {}),
        ...(soldViaPlatform ? { saleAmountSar: parsedSaleAmount } : {}),
        idempotencyKey: soldKeyRef.current,
      });
      await onSoldComplete?.(res);

      if (
        res.commissionRecord.status === 'pending_payment' &&
        res.commissionRecord.commissionAmountSar > 0
      ) {
        setCreatedRecord(res.commissionRecord);
        setTransferAmountInput(String(res.commissionRecord.commissionAmountSar));
        setStep('transfer');
        onNotify?.(
          res.commissionRecord.isPartialSale
            ? bi(
                'تم تسجيل البيع الجزئي وتحديث الكمية المتبقية. يمكنك الآن إرسال بيانات الحوالة.',
                'Partial sale recorded and remaining quantity updated. You can now submit transfer confirmation.'
              )
            : bi(
                'تم تحديد الإعلان كمباع. يمكنك الآن إرسال بيانات حوالة العمولة.',
                'Listing marked as sold. You can now submit your commission transfer confirmation.'
              )
        );
      } else if (res.commissionRecord.isExempt) {
        onNotify?.(
          bi(
            'تم إغلاق البيع بنجاح (معفى من العمولة ضمن عرض الإطلاق)',
            'Sale recorded successfully (exempt under launch promotion).'
          )
        );
        onClose();
      } else {
        onNotify?.(
          res.commissionRecord.isPartialSale
            ? bi(
                'تم تسجيل البيع الجزئي وتحديث العدد المتاح في الإعلان',
                'Partial sale recorded and remaining listing quantity updated.'
              )
            : bi('تم تحديد الإعلان كمباع وإغلاقه بنجاح', 'Listing marked as sold successfully.')
        );
        onClose();
      }
    } catch (err: any) {
      setSoldError(
        err?.message ||
          bi('تعذر تحديث حالة الإعلان إلى مباع', 'Unable to update listing status to sold.')
      );
    } finally {
      setSubmittingSold(false);
    }
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdRecord || submittingTransfer) return;
    setTransferError('');

    const parsedTransfer = Number(transferAmountInput);
    if (!Number.isFinite(parsedTransfer) || parsedTransfer <= 0) {
      setTransferError(
        bi(
          'يرجى إدخال مبلغ الحوالة الصحيح بالريال السعودي',
          'Please enter a valid transfer amount in SAR.'
        )
      );
      return;
    }
    if (
      createdRecord.commissionAmountSar > 0 &&
      parsedTransfer < createdRecord.commissionAmountSar
    ) {
      setTransferError(
        bi(
          `المبلغ المحول يجب ألا يقل عن العمولة المستحقة (${formatPriceSar(createdRecord.commissionAmountSar)})`,
          `Transfer amount must be at least ${formatPriceSar(createdRecord.commissionAmountSar)}.`
        )
      );
      return;
    }
    if (transferReference.trim().length < 2) {
      setTransferError(
        bi(
          'يرجى إدخال رقم مرجع الحوالة (حرفان على الأقل)',
          'Please enter a valid bank transfer reference (at least 2 characters).'
        )
      );
      return;
    }
    if (payerName.trim().length < 2) {
      setTransferError(
        bi(
          'يرجى إدخال اسم صاحب الحساب المحوّل (حرفان على الأقل)',
          'Please enter the account sender name (at least 2 characters).'
        )
      );
      return;
    }

    setSubmittingTransfer(true);
    try {
      const res = await api.submitCommissionPayment({
        recordId: createdRecord.id,
        transferReference: transferReference.trim(),
        payerName: payerName.trim(),
        commissionAmountSar: parsedTransfer,
        transferNote: transferNote.trim(),
        ...(receiptMedia ? { receiptMediaId: receiptMedia.id } : {}),
        idempotencyKey: transferKeyRef.current,
      });
      await onTransferSubmitted?.(res.commissionRecord);
      onNotify?.(
        bi(
          'تم إرسال بيانات الحوالة بنجاح، وستراجعها الإدارة وتعتمدها قريباً',
          'Transfer confirmation submitted. Our admin team will review and approve it shortly.'
        )
      );
      onClose();
    } catch (err: any) {
      setTransferError(
        err?.message || bi('تعذر إرسال بيانات الحوالة', 'Failed to submit transfer confirmation.')
      );
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const handleCopyIban = async () => {
    if (!settings.iban) return;
    const ok = await copyTextWithFallback(settings.iban);
    if (ok) {
      setCopiedIban(true);
      window.setTimeout(() => setCopiedIban(false), 2200);
    }
  };

  if (!listing) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        step === 'question'
          ? bi('تحديد الإعلان كمباع', 'Mark Listing as Sold')
          : bi('تأكيد حوالة عمولة الموقع', 'Confirm Commission Transfer')
      }
      subtitle={listing.title}
      size="lg"
    >
      {step === 'question' ? (
        <form onSubmit={handleConfirmMarkSold} className="space-y-5">
          {soldError && (
            <p
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {soldError}
            </p>
          )}

          {totalListingHeads > 1 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/40 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="mark-sold-quantity"
                  className="text-xs font-bold text-[var(--color-ink)]"
                >
                  {bi(
                    `كمية البيع (المتوفر حالياً: ${totalListingHeads} رأس)`,
                    `Sold Quantity (Currently available: ${totalListingHeads} heads)`
                  )}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(totalListingHeads)}
                    className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      soldQuantityInput === totalListingHeads
                        ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                        : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)]'
                    }`}
                  >
                    {bi(`الكل (${totalListingHeads})`, `All (${totalListingHeads})`)}
                  </button>
                  {totalListingHeads >= 2 && (
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(Math.max(1, Math.floor(totalListingHeads / 2)))}
                      className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        isPartialSale
                          ? 'bg-[var(--color-gold-soft)] text-[var(--color-ink)] border-[var(--color-border)]'
                          : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)]'
                      }`}
                    >
                      {bi('بيع جزئي', 'Partial sale')}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  id="mark-sold-quantity"
                  type="number"
                  min={1}
                  max={totalListingHeads}
                  value={soldQuantityInput}
                  onChange={(e) => handleQuantityChange(Number(e.target.value))}
                  className="w-full sm:w-40 h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                />
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  {isPartialSale
                    ? bi(
                        `بيع جزئي: سيبقى الإعلان منشوراً بعدد (${remainingHeads}) رأس متبقٍ بعد تأكيد هذه الصفقة.`,
                        `Partial sale: Listing will remain published with ${remainingHeads} head(s) remaining.`
                      )
                    : bi(
                        'بيع كامل الكمية: سيتم إغلاق الإعلان وتحويل حالته إلى «مباع».',
                        'Full quantity sold: Listing will be closed and marked as Sold.'
                      )}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <p className="font-display text-base font-bold text-[var(--color-ink)]">
              {bi('هل تم البيع عبر المنصة؟', 'Was this sale completed through the marketplace?')}
            </p>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              {bi(
                `تُحسب عمولة المنصة (${settings.commissionRatePercent}%) على البائع فقط في حال تم البيع عبر المنصة وبعد إتمام البيع، وبإمكانك إغلاق الإعلان دون عمولة إذا تم البيع خارجها.`,
                `The ${settings.commissionRatePercent}% platform commission applies to the seller only when sold through the marketplace. You may close listings sold externally without commission.`
              )}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSoldViaPlatform(true)}
                aria-pressed={soldViaPlatform}
                className={`min-h-[54px] p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
                  soldViaPlatform
                    ? 'border-[var(--color-green-ink)] bg-[var(--color-cream)] ring-2 ring-[var(--color-green-ink)]/20'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)]/40'
                }`}
              >
                <p className="text-sm font-bold text-[var(--color-green-ink)]">
                  {bi('نعم، تم البيع عبر المنصة', 'Yes, sold via the marketplace')}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] mt-0.5">
                  {bi(
                    'أدخل مبلغ البيع لحساب العمولة تلقائياً وإبراء الذمة',
                    'Enter actual sale amount to compute commission automatically'
                  )}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSoldViaPlatform(false)}
                aria-pressed={!soldViaPlatform}
                className={`min-h-[54px] p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
                  !soldViaPlatform
                    ? 'border-[var(--color-green-ink)] bg-[var(--color-cream)] ring-2 ring-[var(--color-green-ink)]/20'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)]/40'
                }`}
              >
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  {bi('لا، تم البيع خارج المنصة', 'No, sold outside the marketplace')}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] mt-0.5">
                  {bi(
                    'تسجيل البيع دون استحقاق عمولة على المنصة',
                    'Record sale closure with no platform commission due'
                  )}
                </p>
              </button>
            </div>
          </div>

          {soldViaPlatform && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/45 p-4 space-y-4">
              <div>
                <label
                  htmlFor="mark-sold-sale-amount"
                  className="block text-xs font-bold text-[var(--color-ink)] mb-1.5"
                >
                  {bi(
                    'مبلغ البيع الإجمالي الفعلي (بالريال السعودي)',
                    'Actual Final Sale Amount (SAR)'
                  )}
                </label>
                <input
                  id="mark-sold-sale-amount"
                  type="number"
                  min={1}
                  step="any"
                  required={soldViaPlatform}
                  value={saleAmountInput}
                  onChange={(e) => {
                    setSaleAmountTouched(true);
                    setSaleAmountInput(e.target.value);
                  }}
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

              {isExempt ? (
                <div className="rounded-xl border border-[var(--color-green-ink)]/30 bg-[var(--color-surface)] p-3.5 flex items-start gap-2.5">
                  <ShieldCheck
                    size={18}
                    className="text-[var(--color-green-ink)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5 text-xs">
                    <p className="font-bold text-[var(--color-green-ink)]">
                      {bi(
                        'عمولة هذه البيعة: 0 ر.س (إعفاء تشجيعي وقت الإطلاق)',
                        'Commission for this sale: 0 SAR (Launch Promo Exempt)'
                      )}
                    </p>
                    <p className="text-[var(--color-muted)] leading-relaxed">
                      {commissionEligibility?.reasonLabel}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--color-border)]/50 bg-[var(--color-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--color-ink)]">
                    <BadgePercent
                      size={18}
                      className="text-[var(--color-green-ink)] shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold">
                        {bi(
                          `عمولة الموقع (${settings.commissionRatePercent}%)`,
                          `Platform Commission (${settings.commissionRatePercent}%)`
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        {bi(
                          'بعد تأكيد البيع سيظهر لك نموذج إرسال الحوالة',
                          'Transfer confirmation form will appear next'
                        )}
                      </p>
                    </div>
                  </div>
                  <p className="font-display text-lg font-extrabold text-[var(--color-green-ink)] tabular-nums">
                    {formatPriceSar(previewCommissionSar)}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submittingSold}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-semibold text-[var(--color-muted)] hover:bg-[var(--color-cream)] cursor-pointer"
            >
              {bi('إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={submittingSold}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submittingSold ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={15} aria-hidden="true" />
              )}
              <span>
                {submittingSold
                  ? bi('جاري التحديث...', 'Updating...')
                  : soldViaPlatform
                  ? bi('تأكيد البيع والمتابعة', 'Confirm Sale & Continue')
                  : isPartialSale
                  ? bi('تسجيل البيع الجزئي', 'Record Partial Sale')
                  : bi('إغلاق الإعلان كمباع', 'Mark Listing Sold')}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmitTransfer} className="space-y-4">
          <div className="rounded-xl border border-[var(--color-green-ink)]/30 bg-[var(--color-cream)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[var(--color-green-ink)] font-bold">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                {createdRecord?.isPartialSale
                  ? bi(
                      'تم تسجيل البيع الجزئي وإشعار الإدارة بنجاح',
                      'Partial sale recorded & admin notified'
                    )
                  : bi(
                      'تم تحديد الإعلان كمباع وإشعار الإدارة بنجاح',
                      'Listing marked sold & admin notified'
                    )}
              </span>
            </div>
            <span className="font-display text-sm font-extrabold text-[var(--color-ink)] tabular-nums">
              {bi('العمولة المستحقة:', 'Commission Due:')}{' '}
              {formatPriceSar(createdRecord?.commissionAmountSar ?? 0)}
            </span>
          </div>

          {/* Platform Bank Details */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-ink)]">
              <Building2 size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
              <span>
                {bi(
                  'بيانات الحساب البنكي الرسمي لتحويل العمولة',
                  'Official Platform Bank Details for Transfer'
                )}
              </span>
            </div>

            {settings.iban ? (
              <div className="space-y-2 text-xs">
                {settings.bankName && (
                  <p className="text-[var(--color-muted)]">
                    {bi('البنك:', 'Bank:')}{' '}
                    <span className="font-bold text-[var(--color-ink)]">{settings.bankName}</span>
                  </p>
                )}
                {settings.accountHolderName && (
                  <p className="text-[var(--color-muted)]">
                    {bi('اسم صاحب الحساب:', 'Account Holder:')}{' '}
                    <span className="font-bold text-[var(--color-ink)]">
                      {settings.accountHolderName}
                    </span>
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-cream)]/60 px-3 py-2">
                  <span
                    dir="ltr"
                    className="font-mono text-xs font-bold text-[var(--color-ink)] tabular-nums"
                  >
                    {formatIbanSpaced(settings.iban)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyIban}
                    className="min-h-[36px] px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-xs font-semibold text-[var(--color-green-ink)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedIban ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                    <span>{copiedIban ? bi('تم النسخ', 'Copied') : bi('نسخ الآيبان', 'Copy IBAN')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {bi(
                  'لم تُضف بيانات الآيبان الرسمي من الإدارة بعد. يمكنك إغلاق النافذة وإكمال تأكيد الحوالة لاحقاً من تبويب المستحقات المالية في لوحة حسابي.',
                  'Official IBAN has not been configured by the administrator yet. You can close this dialog and submit transfer confirmation later from your Financials tab.'
                )}
              </p>
            )}
          </div>

          {transferError && (
            <p
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {transferError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="modal-transfer-ref"
                className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
              >
                {bi('رقم مرجع الحوالة', 'Transfer Reference Number')}
              </label>
              <input
                id="modal-transfer-ref"
                type="text"
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                placeholder={bi('مثال: TRF-884210', 'e.g. TRF-884210')}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="modal-transfer-payer"
                className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
              >
                {bi('اسم صاحب الحساب المحوّل', 'Sender Account Holder Name')}
              </label>
              <input
                id="modal-transfer-payer"
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder={bi('الاسم كما يظهر في البنك', 'Full name on bank account')}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="modal-transfer-amount"
                className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
              >
                {bi('مبلغ الحوالة (ريال سعودي)', 'Transferred Amount (SAR)')}
              </label>
              <input
                id="modal-transfer-amount"
                type="number"
                min={1}
                step="any"
                required
                value={transferAmountInput}
                onChange={(e) => setTransferAmountInput(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="modal-transfer-note"
                className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
              >
                {bi('ملاحظة إضافية (اختياري)', 'Additional Note (Optional)')}
              </label>
              <input
                id="modal-transfer-note"
                type="text"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder={bi('مثال: تحويل مصرف الراجحي', 'e.g. Al Rajhi Bank transfer')}
                className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
              />
            </div>
          </div>

          <ReceiptUploader
            id="modal-transfer-receipt"
            value={receiptMedia}
            onChange={setReceiptMedia}
            disabled={submittingTransfer}
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submittingTransfer}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-semibold text-[var(--color-muted)] hover:bg-[var(--color-cream)] cursor-pointer"
            >
              {bi('الدفع لاحقاً من لوحة حسابي', 'Pay Later from Dashboard')}
            </button>
            <button
              type="submit"
              disabled={submittingTransfer}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submittingTransfer ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard size={15} aria-hidden="true" />
              )}
              <span>
                {submittingTransfer
                  ? bi('جاري الإرسال...', 'Submitting...')
                  : bi('إرسال تأكيد الحوالة', 'Submit Transfer Confirmation')}
              </span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
