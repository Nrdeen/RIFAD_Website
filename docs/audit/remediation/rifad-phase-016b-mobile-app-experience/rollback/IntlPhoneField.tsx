import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Phone, Search, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import {
  DEFAULT_PHONE_COUNTRY,
  filterPhoneCountries,
  listPhoneCountries,
  normalizePhoneToE164,
  type CountryCode,
} from '../lib/phone-e164';
import { sortPhoneCountriesWithGulfPin } from '../lib/phone-country-order';
import { PhoneCountryFlagSvg } from './PhoneCountryFlagSvg';

interface IntlPhoneFieldProps {
  id?: string;
  value: string;
  onChange: (nationalInput: string) => void;
  country: CountryCode;
  onCountryChange: (code: CountryCode) => void;
  onE164Change?: (e164: string | null) => void;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  inputClassName?: string;
  describedBy?: string;
  ariaLabel?: string;
}

function useMobileSheetLayout(): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 767px)').matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

function CountryPickerList({
  listId,
  search,
  setSearch,
  filtered,
  country,
  isEn,
  onPick,
}: {
  listId: string;
  search: string;
  setSearch: (v: string) => void;
  filtered: ReturnType<typeof listPhoneCountries>;
  country: CountryCode;
  isEn: boolean;
  onPick: (code: CountryCode) => void;
}) {
  return (
    <>
      <div className="p-2 border-b border-[var(--color-border)] shrink-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute start-2.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isEn ? 'Search country, ISO, or +code' : 'ابحث بالدولة أو ISO أو الرمز'
            }
            className="w-full h-10 ps-8 pe-2 text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-canvas)]"
            autoComplete="off"
          />
        </div>
      </div>
      <ul
        id={listId}
        role="listbox"
        className="rifad-phone-country-list overflow-y-auto overscroll-contain flex-1 p-1 min-h-0"
      >
        {filtered.map((c) => (
          <li key={c.code}>
            <button
              type="button"
              role="option"
              aria-selected={c.code === country}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[var(--rifad-touch-target,44px)] rounded-xl text-start text-sm hover:bg-[var(--color-canvas)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-gold)]"
              onClick={() => onPick(c.code)}
            >
              <PhoneCountryFlagSvg code={c.code} />
              <span className="font-mono text-xs font-bold text-[var(--color-ink)] w-7 shrink-0">
                {c.code}
              </span>
              <span className="flex-1 truncate text-[var(--color-ink)]">{c.name}</span>
              <span dir="ltr" className="tabular-nums text-[var(--color-muted)] font-semibold text-xs">
                {c.dial}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function IntlPhoneField({
  id,
  value,
  onChange,
  country,
  onCountryChange,
  onE164Change,
  required,
  disabled,
  autoComplete = 'tel',
  inputClassName = '',
  describedBy,
  ariaLabel,
}: IntlPhoneFieldProps) {
  const { lang, isEn } = useI18n();
  const uiIsEn =
    isEn ||
    (typeof document !== 'undefined' && document.documentElement.lang?.toLowerCase().startsWith('en'));
  const listId = useId();
  const sheetTitleId = `${listId}-title`;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const mobileSheet = useMobileSheetLayout();

  const countries = useMemo(
    () => sortPhoneCountriesWithGulfPin(listPhoneCountries(lang === 'en' ? 'en' : 'ar')),
    [lang],
  );
  const filtered = useMemo(() => filterPhoneCountries(countries, search), [countries, search]);
  const selected =
    countries.find((c) => c.code === country) ??
    countries.find((c) => c.code === DEFAULT_PHONE_COUNTRY)!;

  const e164 = useMemo(() => normalizePhoneToE164(value, country), [value, country]);

  useEffect(() => {
    onE164Change?.(e164);
  }, [e164, onE164Change]);

  useEffect(() => {
    if (!open || mobileSheet) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, mobileSheet]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!open || !mobileSheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, mobileSheet]);

  const pickCountry = (code: CountryCode) => {
    onCountryChange(code);
    setOpen(false);
    setSearch('');
  };

  const dialLabel = selected.dial;

  const picker = open ? (
    mobileSheet ? (
      createPortal(
        <div className="fixed inset-0 z-[200] flex flex-col justify-end md:hidden" role="presentation">
          <button
            type="button"
            aria-label={uiIsEn ? 'Close country list' : 'إغلاق قائمة الدول'}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={sheetTitleId}
            className="relative mobile-sheet-enter flex flex-col max-h-[min(78dvh,520px)] rounded-t-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--color-border)] shrink-0">
              <h2 id={sheetTitleId} className="text-sm font-bold text-[var(--color-ink)]">
                {uiIsEn ? 'Country code' : 'رمز الدولة'}
              </h2>
              <button
                type="button"
                className="min-h-[var(--rifad-touch-target,44px)] min-w-[var(--rifad-touch-target,44px)] flex items-center justify-center rounded-xl text-[var(--color-muted)] hover:bg-[var(--color-canvas)] cursor-pointer"
                onClick={() => setOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <CountryPickerList
              listId={listId}
              search={search}
              setSearch={setSearch}
              filtered={filtered}
              country={country}
              isEn={uiIsEn}
              onPick={pickCountry}
            />
          </div>
        </div>,
        document.body,
      )
    ) : (
      <div
        className="hidden md:flex absolute z-50 top-full mt-1 end-0 w-[min(20rem,92vw)] max-h-72 flex-col overflow-hidden bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl shadow-lg"
      >
        <CountryPickerList
          listId={listId}
          search={search}
          setSearch={setSearch}
          filtered={filtered}
          country={country}
          isEn={uiIsEn}
          onPick={pickCountry}
        />
      </div>
    )
  ) : null;

  return (
    <div
      ref={wrapRef}
      className="rifad-intl-phone relative flex gap-0 rounded-2xl border border-[var(--color-border)] bg-[var(--color-canvas)] focus-within:border-[var(--color-gold)] focus-within:ring-2 focus-within:ring-[var(--color-gold)]/30"
      data-testid="intl-phone-field"
    >
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-label={uiIsEn ? `Country ${selected.code} ${dialLabel}` : `الدولة ${selected.code} ${dialLabel}`}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 shrink-0 px-2 sm:px-2.5 border-e border-[var(--color-border)] min-h-[var(--rifad-touch-target,48px)] text-xs font-bold text-[var(--color-ink)] cursor-pointer disabled:opacity-60"
      >
        <PhoneCountryFlagSvg code={selected.code} className="hidden sm:block" />
        <span className="font-mono text-[11px] sm:text-xs">{selected.code}</span>
        <span dir="ltr" className="tabular-nums text-[var(--color-muted)] font-semibold">
          {dialLabel}
        </span>
        <ChevronDown size={14} className="text-[var(--color-muted)]" aria-hidden="true" />
      </button>

      <div className="relative flex-1 min-w-0">
        <Phone
          size={15}
          className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={country === 'SA' ? '5XXXXXXXX' : uiIsEn ? 'Mobile number' : 'رقم الجوال'}
          className={`w-full min-h-[var(--rifad-touch-target,48px)] ps-9 pe-3 bg-transparent text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/75 focus:outline-none tabular-nums ${inputClassName}`}
        />
      </div>

      {picker}
    </div>
  );
}