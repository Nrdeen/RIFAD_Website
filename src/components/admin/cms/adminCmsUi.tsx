import { createContext, useContext, useMemo, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import type { CmsValidationIssue } from '../../../lib/cms/types';
import { Modal } from '../../Modal';

export interface AdminLabel {
  ar: string;
  en: string;
}

export const AdminCmsLocaleContext = createContext<{ isEn: boolean }>({ isEn: false });

/** Stable per-language helpers (safe to use as hook dependencies). */
export function useAdminT() {
  const { isEn } = useContext(AdminCmsLocaleContext);
  return useMemo(
    () => ({
      isEn,
      t: (ar: string, en: string) => (isEn ? en : ar),
      l: (label?: AdminLabel | null) => (label ? (isEn ? label.en || label.ar : label.ar || label.en) : ''),
    }),
    [isEn]
  );
}

/* ------------------------------------------------------------------ Buttons */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[#103D35] text-white hover:bg-[#176B53] border border-[#103D35] disabled:bg-[#103D35]/50 disabled:border-transparent',
  secondary:
    'bg-white text-[#192B26] border border-[#E3E8E4] hover:bg-[#F7F8F6] hover:border-[#C9D2CC] dark:bg-transparent dark:text-[var(--color-ink)] dark:border-[var(--color-border)]',
  danger: 'bg-white text-[#B42318] border border-[#B42318]/30 hover:bg-[#FEF3F2] dark:bg-transparent',
  ghost: 'bg-transparent text-[#176B53] border border-transparent hover:bg-[#F7F8F6] dark:hover:bg-white/5',
  gold: 'bg-[#C4A16B] text-[#192B26] border border-[#C4A16B] hover:bg-[#D4B07A]',
};

export function CmsButton({
  variant = 'secondary',
  size = 'md',
  icon,
  busy = false,
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  busy?: boolean;
}) {
  const sizing = size === 'sm' ? 'h-8 px-2.5 text-[12px] gap-1' : 'h-9 px-3.5 text-[13px] gap-1.5';
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      className={`inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4A16B] ${sizing} ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Layout */

export function CmsCard({
  title,
  description,
  actions,
  children,
  id,
  className = '',
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`rounded-xl border border-[#E3E8E4] bg-white dark:bg-[var(--color-surface)] dark:border-[var(--color-border)] ${className}`}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3E8E4] dark:border-[var(--color-border)] px-4 py-3">
          <div className="min-w-0">
            {title && <h3 className="text-[14px] font-bold text-[#192B26] dark:text-[var(--color-ink)]">{title}</h3>}
            {description && (
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#64716B] dark:text-[var(--color-muted)]">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function FieldShell({
  label,
  help,
  issues = [],
  htmlFor,
  counter,
  children,
  required,
  trailing,
}: {
  label?: ReactNode;
  help?: ReactNode;
  issues?: CmsValidationIssue[];
  htmlFor?: string;
  counter?: ReactNode;
  children: ReactNode;
  required?: boolean;
  trailing?: ReactNode;
}) {
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  return (
    <div className="space-y-1.5" data-invalid={errors.length ? 'true' : undefined}>
      {(label || counter || trailing) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={htmlFor} className="text-[12.5px] font-semibold text-[#192B26] dark:text-[var(--color-ink)]">
              {label}
              {required && <span className="text-[#B42318] ms-0.5" aria-hidden="true">*</span>}
            </label>
          )}
          <div className="flex items-center gap-2">
            {counter && <span className="text-[11px] tabular-nums text-[#64716B]">{counter}</span>}
            {trailing}
          </div>
        </div>
      )}
      {children}
      {help && <p className="text-[11.5px] leading-relaxed text-[#64716B] dark:text-[var(--color-muted)]">{help}</p>}
      {errors.map((issue, i) => (
        <p key={`e${i}`} role="alert" className="flex items-start gap-1 text-[11.5px] font-semibold text-[#B42318]">
          <XCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{issue.message}</span>
        </p>
      ))}
      {warnings.map((issue, i) => (
        <p key={`w${i}`} className="flex items-start gap-1 text-[11.5px] font-semibold text-[#B54708]">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{issue.message}</span>
        </p>
      ))}
    </div>
  );
}

export const INPUT_CLASS =
  'w-full min-h-[38px] rounded-lg border border-[#E3E8E4] bg-white px-3 text-[13px] text-[#192B26] placeholder:text-[#64716B]/70 focus:outline-none focus:border-[#176B53] focus:ring-2 focus:ring-[#176B53]/15 disabled:bg-[#F7F8F6] disabled:text-[#64716B] dark:bg-[var(--color-canvas)] dark:text-[var(--color-ink)] dark:border-[var(--color-border)]';

export const TEXTAREA_CLASS = `${INPUT_CLASS} py-2 leading-relaxed`;

/* ------------------------------------------------------------------ Status */

export type StatusTone = 'published' | 'draft' | 'scheduled' | 'default' | 'legacy' | 'archived' | 'failed' | 'neutral';

const STATUS_CLASSES: Record<StatusTone, string> = {
  published: 'bg-[#E7F4EE] text-[#176B53] border-[#176B53]/25',
  draft: 'bg-[#FFF6E5] text-[#93370D] border-[#C4A16B]/40',
  scheduled: 'bg-[#EEF4FF] text-[#1D4ED8] border-[#1D4ED8]/20',
  default: 'bg-[#F7F8F6] text-[#64716B] border-[#E3E8E4]',
  legacy: 'bg-[#F4F0FA] text-[#6941C6] border-[#6941C6]/20',
  archived: 'bg-[#F2F4F7] text-[#475467] border-[#D0D5DD]',
  failed: 'bg-[#FEF3F2] text-[#B42318] border-[#B42318]/25',
  neutral: 'bg-white text-[#192B26] border-[#E3E8E4]',
};

export function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${STATUS_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function InlineAlert({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success';
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const styles = {
    info: { box: 'bg-[#EEF4FF] border-[#1D4ED8]/20 text-[#1E3A8A]', Icon: Info },
    warning: { box: 'bg-[#FFF6E5] border-[#C4A16B]/50 text-[#7A2E0E]', Icon: AlertTriangle },
    error: { box: 'bg-[#FEF3F2] border-[#B42318]/25 text-[#912018]', Icon: XCircle },
    success: { box: 'bg-[#E7F4EE] border-[#176B53]/25 text-[#0F5132]', Icon: CheckCircle2 },
  }[tone];
  const Icon = styles.Icon;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-[12.5px] leading-relaxed ${styles.box}`}
    >
      <div className="flex min-w-0 items-start gap-2">
        <Icon size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          {title && <p className="font-bold">{title}</p>}
          {children && <div>{children}</div>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#C9D2CC] bg-[#F7F8F6] px-6 py-10 text-center dark:bg-transparent dark:border-[var(--color-border)]">
      <p className="text-[13.5px] font-bold text-[#192B26] dark:text-[var(--color-ink)]">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-[12.5px] text-[#64716B]">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-12 text-[13px] text-[#64716B]">
      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  tone = 'primary',
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useAdminT();
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title} size="md">
      <div className="space-y-4">
        {message && <div className="text-[13px] leading-relaxed text-[#192B26] dark:text-[var(--color-ink)]">{message}</div>}
        {children}
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#E3E8E4] pt-3 dark:border-[var(--color-border)]">
          <CmsButton onClick={onClose} disabled={busy}>
            {t('إلغاء', 'Cancel')}
          </CmsButton>
          <CmsButton variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} busy={busy}>
            {confirmLabel}
          </CmsButton>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- Riyadh time */

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

/** `YYYY-MM-DDTHH:mm` in Asia/Riyadh (UTC+3, no daylight saving) → ISO UTC. */
export function riyadhLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) - RIYADH_OFFSET_MS;
  return Number.isFinite(utc) ? new Date(utc).toISOString() : null;
}

export function isoToRiyadhLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + RIYADH_OFFSET_MS).toISOString().slice(0, 16);
}

export function formatRiyadh(iso: string | null | undefined, isEn: boolean): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  try {
    return new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-SA-u-nu-latn-ca-gregory', {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return isoToRiyadhLocal(iso).replace('T', ' ');
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
