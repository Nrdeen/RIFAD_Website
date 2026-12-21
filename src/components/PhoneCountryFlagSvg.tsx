import type { CountryCode } from '../lib/phone-e164';

const BUNDLED_FLAG_CODES = new Set<CountryCode>(['SA', 'AE', 'KW', 'BH', 'OM', 'QA']);

interface PhoneCountryFlagSvgProps {
  code: CountryCode;
  className?: string;
}

/** Bundled SVG flags for GCC; other regions show ISO code text only (016B policy). */
export function PhoneCountryFlagSvg({ code, className = '' }: PhoneCountryFlagSvgProps) {
  const iso = code.toUpperCase();
  if (BUNDLED_FLAG_CODES.has(code)) {
    return (
      <img
        src={`/assets/phone-flags/${iso}.svg`}
        alt=""
        width={20}
        height={14}
        className={`rounded-sm object-cover shrink-0 ${className}`}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex min-w-[1.75rem] justify-center font-mono text-[10px] font-bold text-[var(--color-muted)] ${className}`}
    >
      {iso}
    </span>
  );
}