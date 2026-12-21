import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  ImageOff,
  Info,
  Search,
  X,
} from 'lucide-react';
import type { Language } from '../types/account';

/* ---------- Buttons ---------- */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[#4E3B29] text-white hover:bg-[#34271D] active:bg-[#2A1F17] dark:bg-[#C79A54] dark:text-[#1A140D] dark:hover:bg-[#D5A964] border border-transparent shadow-xs',
  secondary:
    'bg-[#F3EBDD] text-[#34271D] hover:bg-[#EAE0CE] border border-[#E2D4BC] dark:bg-[#33271C] dark:text-[#F5EFE4] dark:border-[#4B3926] dark:hover:bg-[#3E3022]',
  outline:
    'bg-white text-[#29251F] hover:bg-[#FAF9F6] border border-[#DFD9CE] hover:border-[#C79A54] dark:bg-[#281F17] dark:text-[#F5EFE4] dark:border-[#423222] dark:hover:bg-[#33271C] dark:hover:border-[#C79A54]',
  ghost:
    'bg-transparent text-[#575148] hover:bg-[#FAF9F6] hover:text-[#29251F] dark:text-[#CBBCA4] dark:hover:bg-[#2B2118] dark:hover:text-[#F5EFE4] border border-transparent',
  danger:
    'bg-[#FCF0EE] text-[#8F2F28] hover:bg-[#F7DFDB] border border-[#ECCBC6] dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60 dark:hover:bg-red-950/60',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5',
  md: 'h-10 px-4.5 text-[13px] gap-2',
  lg: 'h-11 px-6 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
}

/* ---------- Form Controls ---------- */
interface FieldProps {
  label?: string;
  readOnlyLabel?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  readOnlyLabel,
  hint,
  error,
  children,
  className = '',
}: FieldProps) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      {label && (
        <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-[#29251F] dark:text-[var(--color-ink)]">
          <span>{label}</span>
          {readOnlyLabel && (
            <span className="text-[11px] font-normal text-[#756F65] dark:text-[var(--color-muted)]">
              {readOnlyLabel}
            </span>
          )}
        </span>
      )}
      {children}
      {error ? (
        <span className="block text-xs text-[#8F2F28] dark:text-red-300">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-[#6E675C] dark:text-[var(--color-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

export const INPUT_CLASS =
  'w-full h-11 rounded-lg bg-white dark:bg-[#1E1711] border border-[#DED8CD] dark:border-[var(--color-border)] px-3.5 text-sm text-[#29251F] dark:text-[var(--color-ink)] placeholder:text-[#8F887C] dark:placeholder:text-[#A0927D] transition-colors duration-150 hover:border-[#C9C0B1] dark:hover:border-[#5C4732] focus:border-[#C79A54] focus:ring-2 focus:ring-[#C79A54]/20 focus:outline-none disabled:bg-[#F4F1EC] dark:disabled:bg-[#231B14] disabled:border-[#E5E0D7] dark:disabled:border-[#3A2D20] disabled:text-[#6B655B] dark:disabled:text-[#9A8C78] disabled:cursor-not-allowed';

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${INPUT_CLASS} ${className}`} {...props} />;
}

interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  lang: Language;
}

export function PasswordInput({ lang, className = '', ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        className={`${INPUT_CLASS} ${lang === 'ar' ? 'pl-11' : 'pr-11'} ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={
          visible
            ? lang === 'ar'
              ? 'إخفاء كلمة المرور'
              : 'Hide password'
            : lang === 'ar'
            ? 'إظهار كلمة المرور'
            : 'Show password'
        }
        title={
          visible
            ? lang === 'ar'
              ? 'إخفاء'
              : 'Hide'
            : lang === 'ar'
            ? 'إظهار'
            : 'Show'
        }
        className={`absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-[#6E675C] hover:text-[#29251F] hover:bg-[#FAF9F6] dark:text-[#CBBCA4] dark:hover:text-[#F5EFE4] dark:hover:bg-[#33271C] transition-colors cursor-pointer ${
          lang === 'ar' ? 'left-1' : 'right-1'
        }`}
      >
        {visible ? (
          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
        ) : (
          <Eye className="w-4 h-4" strokeWidth={1.75} />
        )}
      </button>
    </div>
  );
}

export function Textarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-lg bg-white dark:bg-[#1E1711] border border-[#DED8CD] dark:border-[var(--color-border)] px-3.5 py-2.5 text-sm text-[#29251F] dark:text-[var(--color-ink)] placeholder:text-[#8F887C] dark:placeholder:text-[#A0927D] transition-colors duration-150 hover:border-[#C9C0B1] dark:hover:border-[#5C4732] focus:border-[#C79A54] focus:ring-2 focus:ring-[#C79A54]/20 focus:outline-none resize-y min-h-[92px] leading-relaxed ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${INPUT_CLASS} cursor-pointer ${className}`} {...props}>
      {children}
    </select>
  );
}

interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  lang: Language;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  lang,
  placeholder,
  className = '',
  ...props
}: SearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className={`w-4 h-4 text-[#7E776B] dark:text-[#B5A58E] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
          lang === 'ar' ? 'right-3.5' : 'left-3.5'
        }`}
        strokeWidth={1.75}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full h-10 rounded-lg bg-[#FAF9F6] dark:bg-[#1E1711] border border-[#E2DDD3] dark:border-[var(--color-border)] text-sm text-[#29251F] dark:text-[var(--color-ink)] placeholder:text-[#8F887C] dark:placeholder:text-[#A0927D] transition-colors hover:border-[#CEC6B8] dark:hover:border-[#5C4732] focus:bg-white dark:focus:bg-[#231B14] focus:border-[#C79A54] focus:ring-2 focus:ring-[#C79A54]/20 focus:outline-none ${
          lang === 'ar' ? 'pr-10 pl-8' : 'pl-10 pr-8'
        }`}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
          className={`absolute top-1/2 -translate-y-1/2 p-1 text-[#7E776B] hover:text-[#29251F] dark:text-[#CBBCA4] dark:hover:text-[#F5EFE4] cursor-pointer ${
            lang === 'ar' ? 'left-2' : 'right-2'
          }`}
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

/* ---------- Surfaces & Headers ---------- */
export function Card({
  children,
  className = '',
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      className={`rifad-card-hover bg-white dark:bg-[var(--color-surface)] border border-[#E8E4DC] dark:border-[var(--color-border)] rounded-xl ${
        padded ? 'p-4 sm:p-5 lg:p-6' : ''
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${className}`}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] leading-snug">{title}</h2>
        {description && (
          <p className="text-xs text-[#6E675C] dark:text-[var(--color-muted)] mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  meta,
  icon,
  highlight = false,
  onClick,
}: {
  label: string;
  value: string;
  meta?: string;
  icon?: React.ReactNode;
  highlight?: boolean;
  onClick?: () => void;
}) {
  const inner = (
    <div className="flex items-start justify-between gap-2 sm:gap-3">
      <div className="min-w-0 flex-1">
        <span className="text-[11.5px] sm:text-xs font-medium text-[#6E675C] dark:text-[var(--color-muted)] block leading-snug">
          {label}
        </span>
        <span className="text-lg sm:text-[22px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] tabular-nums block mt-1.5 tracking-tight leading-none">
          {value}
        </span>
        {meta && (
          <span
            className={`text-[11px] block mt-2 leading-snug ${
              highlight ? 'text-[#8F5B14] dark:text-[#E6C891] font-medium' : 'text-[#857D71] dark:text-[#B5A58E]'
            }`}
          >
            {meta}
          </span>
        )}
      </div>
      {icon && (
        <span className="hidden sm:flex w-8 h-8 rounded-lg bg-white dark:bg-[#231B14] border border-[#E6E1D8] dark:border-[var(--color-border)] text-[#4E3B29] dark:text-[#E6C891] items-center justify-center shrink-0">
          {icon}
        </span>
      )}
    </div>
  );

  const surface = highlight
    ? 'bg-[#FBF8F1] dark:bg-[#332619] border-[#E7D8BC] dark:border-[#6B5030]'
    : 'bg-[#FAF9F6] dark:bg-[#281F17] border-[#E8E4DC] dark:border-[var(--color-border)]';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`rifad-card-hover w-full text-start border rounded-xl p-3.5 sm:p-4 cursor-pointer ${surface}`}
      >
        {inner}
      </button>
    );
  }

  return <div className={`rifad-card-hover border rounded-xl p-3.5 sm:p-4 ${surface}`}>{inner}</div>;
}

/* ---------- Semantic Status Indicator (Accessible icon + label + calm surface) ---------- */
export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'gold';

const STATUS_STYLES: Record<StatusTone, { cls: string; Icon: typeof CheckCircle2 }> = {
  success: {
    cls: 'bg-[#EFF5F1] text-[#245940] border-[#D6E6DB] dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50',
    Icon: CheckCircle2,
  },
  warning: {
    cls: 'bg-[#FBF4E7] text-[#865812] border-[#EEDBB8] dark:bg-[#382A16] dark:text-[#F0CF95] dark:border-[#6B5027]',
    Icon: Clock,
  },
  danger: {
    cls: 'bg-[#FCF0EE] text-[#8F2F28] border-[#F0D3CE] dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/55',
    Icon: AlertCircle,
  },
  gold: {
    cls: 'bg-[#F6EFE2] text-[#785926] border-[#E6D7BA] dark:bg-[#362819] dark:text-[#E6C891] dark:border-[#694E2C]',
    Icon: CheckCircle2,
  },
  neutral: {
    cls: 'bg-[#F3F0EA] text-[#5C564D] border-[#E3DDD2] dark:bg-[#2E241A] dark:text-[#CBBCA4] dark:border-[#4A3928]',
    Icon: Info,
  },
};

export function StatusText({
  tone,
  label,
  className = '',
}: {
  tone: StatusTone;
  label: string;
  className?: string;
}) {
  const { cls, Icon } = STATUS_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-md border ${cls} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
      <span>{label}</span>
    </span>
  );
}

/* ---------- Segmented Filter Tabs ---------- */
export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 bg-[#FAF9F6] dark:bg-[#231B14] border border-[#E5E0D6] dark:border-[var(--color-border)] rounded-lg overflow-x-auto max-w-full rifad-scroll ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer flex items-center gap-1.5 ${
              active
                ? 'bg-[#4E3B29] text-white dark:bg-[#C79A54] dark:text-[#1A140D] shadow-xs'
                : 'text-[#5E584F] hover:text-[#29251F] hover:bg-white/70 dark:text-[#CBBCA4] dark:hover:text-[#F5EFE4] dark:hover:bg-[#33271C]'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`tabular-nums text-[11px] ${
                  active ? 'text-[#E8D5B2] dark:text-[#2E2216]' : 'text-[#878074] dark:text-[#A89A85]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Toggle Switch ---------- */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  stateLabelOn,
  stateLabelOff,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  stateLabelOn?: string;
  stateLabelOff?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-[#29251F] dark:text-[var(--color-ink)]">{label}</p>
        {description && (
          <p className="text-xs text-[#6E675C] dark:text-[var(--color-muted)] mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        {(stateLabelOn || stateLabelOff) && (
          <span className={`text-[11px] font-medium hidden sm:inline ${checked ? 'text-[#4E3B29] dark:text-[#E6C891]' : 'text-[#827B70] dark:text-[#A89A85]'}`}>
            {checked ? stateLabelOn : stateLabelOff}
          </span>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex items-center h-6 w-11 p-[2px] shrink-0 rounded-full border transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            checked
              ? 'bg-[#4E3B29] border-[#4E3B29] dark:bg-[#C79A54] dark:border-[#C79A54] justify-end'
              : 'bg-[#E2DDD3] border-[#D0C9BC] dark:bg-[#3A2D20] dark:border-[#534130] justify-start'
          }`}
        >
          <span className="pointer-events-none inline-block h-[18px] w-[18px] rounded-full bg-white shadow-xs transition-transform duration-150" />
        </button>
      </div>
    </div>
  );
}

/* ---------- SafeImage with CSS Fallback ---------- */
export function SafeImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F4F1EC] dark:bg-[#231B14] text-[#857D71] dark:text-[#B5A58E] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5 mb-1" strokeWidth={1.5} />
        <span className="text-[11px] px-2 text-center truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

/* ---------- Avatar ---------- */
export function Avatar({
  src,
  name,
  initials,
  size = 'md',
  editable = false,
  onEditClick,
  editLabel,
}: {
  src?: string;
  name: string;
  initials?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  editable?: boolean;
  onEditClick?: () => void;
  editLabel?: string;
}) {
  const dims: Record<string, string> = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-base',
    xl: 'w-20 h-20 text-lg',
  };

  const [imgErr, setImgErr] = useState(false);
  const displayInitials =
    initials ||
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('');

  return (
    <div className="relative inline-flex shrink-0">
      {src && !imgErr ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className={`${dims[size]} rounded-full object-cover border border-[#E2DDD3] dark:border-[var(--color-border)] bg-[#F4F1EC] dark:bg-[#231B14]`}
        />
      ) : (
        <div
          className={`${dims[size]} rounded-full bg-[#F3EBDD] dark:bg-[#332619] border border-[#E2D2B8] dark:border-[#5C452C] text-[#4E3B29] dark:text-[#E6C891] font-semibold flex items-center justify-center`}
        >
          {displayInitials}
        </div>
      )}
      {editable && (
        <button
          type="button"
          onClick={onEditClick}
          aria-label={editLabel || 'Change photo'}
          title={editLabel || 'Change photo'}
          className="absolute -bottom-0.5 -end-0.5 w-6 h-6 rounded-full bg-[#4E3B29] dark:bg-[#C79A54] text-white dark:text-[#1A140D] hover:bg-[#34271D] dark:hover:bg-[#D5A964] border-2 border-white dark:border-[#281F17] flex items-center justify-center shadow-xs cursor-pointer transition-colors"
        >
          <Camera className="w-3 h-3" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

/* ---------- Modal Dialog ---------- */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'max-w-lg',
  lang,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  lang: Language;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-[#29251F]/35 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        className={`relative w-full ${maxWidth} bg-white dark:bg-[#281F17] border border-[#E8E4DC] dark:border-[var(--color-border)] rounded-xl shadow-lg max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E8E4DC] dark:border-[var(--color-border)]">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#29251F] dark:text-[var(--color-ink)]">{title}</h3>
            {description && (
              <p className="text-xs text-[#6E675C] dark:text-[var(--color-muted)] mt-1 leading-relaxed">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E675C] hover:bg-[#FAF9F6] hover:text-[#29251F] dark:text-[#CBBCA4] dark:hover:bg-[#33271C] dark:hover:text-[#F5EFE4] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto rifad-scroll">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#E8E4DC] dark:border-[var(--color-border)] bg-[#FAF9F6] dark:bg-[#231B14] rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Empty State, Inline Notice, Pagination ---------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-xl border border-dashed border-[#DAD3C6] dark:border-[var(--color-border)] bg-[#FAF9F6]/70 dark:bg-[#231B14]/70">
      <div className="w-11 h-11 rounded-full bg-[#F3EBDD] dark:bg-[#332619] text-[#4E3B29] dark:text-[#E6C891] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#29251F] dark:text-[var(--color-ink)]">{title}</h3>
      <p className="text-xs text-[#6E675C] dark:text-[var(--color-muted)] mt-1 max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function InlineNotice({
  tone = 'neutral',
  title,
  children,
  className = '',
}: {
  tone?: 'neutral' | 'warning' | 'success' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    neutral: 'bg-[#FAF9F6] border-[#E5E0D6] text-[#575148] dark:bg-[#231B14] dark:border-[var(--color-border)] dark:text-[#CBBCA4]',
    warning: 'bg-[#FBF4E7] border-[#EEDBB8] text-[#7A5114] dark:bg-[#382A16] dark:border-[#6B5027] dark:text-[#F0CF95]',
    success: 'bg-[#EFF5F1] border-[#D0E3D7] text-[#245940] dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300',
    danger: 'bg-[#FCF0EE] border-[#F0D3CE] text-[#8F2F28] dark:bg-red-950/40 dark:border-red-900/55 dark:text-red-300',
  };
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-xs leading-relaxed ${styles[tone]} ${className}`}
    >
      {title && <p className="font-semibold mb-0.5 text-[#29251F] dark:text-[var(--color-ink)]">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
  lang,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  lang: Language;
}) {
  if (totalPages <= 1) return null;
  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;
  return (
    <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E8E4DC] dark:border-[var(--color-border)] text-xs text-[#6E675C] dark:text-[var(--color-muted)]">
      <span className="tabular-nums">
        {lang === 'ar'
          ? `صفحة ${page} من ${totalPages}`
          : `Page ${page} of ${totalPages}`}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          aria-label={lang === 'ar' ? 'السابق' : 'Previous'}
          className="h-8 w-8 rounded-lg border border-[#E2DDD3] dark:border-[var(--color-border)] bg-white dark:bg-[#231B14] hover:bg-[#FAF9F6] dark:hover:bg-[#33271C] flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <PrevIcon className="w-4 h-4" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          aria-label={lang === 'ar' ? 'التالي' : 'Next'}
          className="h-8 w-8 rounded-lg border border-[#E2DDD3] dark:border-[var(--color-border)] bg-white dark:bg-[#231B14] hover:bg-[#FAF9F6] dark:hover:bg-[#33271C] flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <NextIcon className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

/* ---------- Toast Notification ---------- */
export function ToastBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 inset-x-0 flex justify-center px-4 z-[60] pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center gap-2.5 bg-[#34271D] text-white text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-lg border border-[#4E3B29] max-w-full">
        <CheckCircle2 className="w-4 h-4 text-[#D6BA8A] shrink-0" strokeWidth={1.85} />
        <span className="truncate">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="text-white/70 hover:text-white ms-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
