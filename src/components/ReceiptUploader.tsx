import { useId, useRef, useState } from 'react';
import { ExternalLink, FileText, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { UploadedMedia } from '../types/marketplace';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

interface ReceiptUploaderProps {
  value: UploadedMedia | null;
  onChange: (media: UploadedMedia | null) => void;
  disabled?: boolean;
  id?: string;
}

export function ReceiptUploader({ value, onChange, disabled = false, id }: ReceiptUploaderProps) {
  const { bi } = useI18n();
  const autoId = useId();
  const inputId = id || autoId;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');

    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      setError(
        bi(
          'حجم ملف الإيصال يجب ألا يتجاوز 5 ميجابايت.',
          'Receipt file size must not exceed 5 MB.'
        )
      );
      return;
    }

    const lowerName = file.name.toLowerCase();
    const mimeOk =
      ALLOWED_MIME_PREFIXES.includes(file.type) ||
      /\.(jpe?g|png|webp|pdf)$/i.test(lowerName);
    if (!mimeOk) {
      setError(
        bi(
          'الصيغ المدعومة لإيصال الحوالة: JPG أو PNG أو WebP أو PDF فقط.',
          'Supported receipt formats: JPG, PNG, WebP, or PDF only.'
        )
      );
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadMedia(file, 'receipt');
      onChange(res.media);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : bi('تعذر رفع ملف الإيصال، حاول مرة أخرى.', 'Failed to upload receipt file.')
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    if (!value || disabled || uploading) return;
    const prevId = value.id;
    onChange(null);
    setError('');
    api.deleteMedia(prevId).catch(() => {});
  };

  const isPdf = value?.mimeType === 'application/pdf';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--color-ink)]">
          {bi('إرفاق صورة أو ملف إيصال الحوالة (اختياري)', 'Attach Bank Transfer Receipt (Optional)')}
        </label>
        <span className="text-[11px] text-[var(--color-muted)]">
          {bi('JPG / PNG / WebP / PDF · حد أقصى 5 م.ب', 'JPG / PNG / WebP / PDF · Max 5 MB')}
        </span>
      </div>

      {value ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/60 p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <span className="w-10 h-10 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                <FileText size={18} aria-hidden="true" />
              </span>
            ) : (
              <img
                src={value.url}
                alt={value.originalName}
                className="w-10 h-10 rounded-lg object-cover border border-[var(--color-border)] shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-ink)] truncate">
                {value.originalName}
              </p>
              <a
                href={value.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-green-ink)] hover:underline mt-0.5"
              >
                <span>{bi('معاينة الملف المرفوع', 'Preview uploaded file')}</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            </div>
          </div>

          <button
            type="button"
            disabled={disabled || uploading}
            onClick={handleRemove}
            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>{bi('إزالة', 'Remove')}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            disabled={disabled || uploading}
            className="sr-only"
          />
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => inputRef.current?.click()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-cream)]/35 hover:border-[var(--color-green-ink)] hover:bg-[var(--color-cream)]/60 text-xs font-semibold text-[var(--color-ink)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 size={15} className="animate-spin text-[var(--color-green-ink)]" aria-hidden="true" />
            ) : (
              <UploadCloud size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
            )}
            <span>
              {uploading
                ? bi('جاري رفع الإيصال بأمان...', 'Uploading receipt securely...')
                : bi('اختر صورة الإيصال أو ملف PDF', 'Choose receipt image or PDF')}
            </span>
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2"
        >
          {error}
        </p>
      )}
    </div>
  );
}
