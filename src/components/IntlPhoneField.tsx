import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Phone, Search, X } from 'lucide-react';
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
  activeIndex,
  setActiveIndex,
  autoFocusSearch,
  isEn,
  onPick,
}: {
  listId: string;
  search: string;
  setSearch: (v: string) => void;
  filtered: ReturnType<typeof listPhoneCountries>;
  country: CountryCode;
  activeIndex: number;
  setActiveIndex: (idx: number) => void;
  autoFocusSearch: boolean;
  isEn: boolean;
  onPick: (code: CountryCode) => void;
}) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!autoFocusSearch) return;
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [autoFocusSearch]);

  useEffect(() => {
    if (activeIndex < 0 || activeIndex >= filtered.length) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, filtered.length]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filtered.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(activeIndex < filtered.length - 1 ? activeIndex + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(activeIndex > 0 ? activeIndex - 1 : filtered.length - 1);
    } else if (e.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      onPick(filtered[activeIndex].code);
    }
  };

  return (
    <>
      <div className="p-2.5 border-b border-[var(--color-border)] shrink-0">
        <div className="relative">
          <Search
            size={15}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={
              isEn ? 'Search country or dial code' : 'ابحث باسم الدولة أو الرمز'
            }
            aria-label={isEn ? 'Search countries' : 'بحث في قائمة الدول'}
            aria-controls={listId}
            aria-activedescendant={
              activeIndex >= 0 && filtered[activeIndex]
                ? `${listId}-opt-${filtered[activeIndex].code}`
                : undefined
            }
            className="w-full h-10 ps-9 pe-8 text-sm rounded-lg border border-[var(--color-border)] bg-[#FAF8F4] dark:bg-[#1E1711] text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/75 focus:outline-none focus:border-[#C79A54] focus:bg-white dark:focus:bg-[#231B14] transition-colors"
            autoComplete="off"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveIndex(0);
                searchInputRef.current?.focus();
              }}
              aria-label={isEn ? 'Clear search' : 'مسح البحث'}
              className="absolute end-1.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-warm)] cursor-pointer transition-colors"
            >
              <X size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <ul
        id={listId}
        role="listbox"
        className="rifad-phone-country-list overflow-y-auto overscroll-contain flex-1 p-1.5 min-h-0 space-y-0.5"
      >
        {filtered.length === 0 ? (
          <li className="px-3 py-6 text-center text-xs font-medium text-[var(--color-muted)]">
            {isEn ? 'No matching countries found' : 'لا توجد دولة مطابقة للبحث'}
          </li>
        ) : (
          filtered.map((c, idx) => {
            const isSelected = c.code === country;
            const isHighlighted = idx === activeIndex;
            return (
              <li key={c.code}>
                <button
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  id={`${listId}-opt-${c.code}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[42px] md:min-h-[40px] rounded-lg text-start text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C79A54] ${
                    isSelected
                      ? 'bg-[#FAF4E8] dark:bg-[#382B1E] text-[#4E3B29] dark:text-[#F6EFE4] font-bold'
                      : isHighlighted
                        ? 'bg-[#FAF7F2] dark:bg-[#2F2418] text-[var(--color-ink)]'
                        : 'text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[#2F2418]'
                  }`}
                  onClick={() => onPick(c.code)}
                >
                  <PhoneCountryFlagSvg code={c.code} />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span
                    dir="ltr"
                    className={`tabular-nums text-xs shrink-0 ${
                      isSelected
                        ? 'text-[#7A582B] dark:text-[#E6C891] font-bold'
                        : 'text-[var(--color-muted)] font-semibold'
                    }`}
                  >
                    {c.dial}
                  </span>
                  {isSelected ? (
                    <Check
                      size={14}
                      strokeWidth={2.5}
                      className="text-[#C79A54] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="w-[14px] shrink-0" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })
        )}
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
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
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
    if (!open) return;
    const idx = filtered.findIndex((c) => c.code === country);
    setActiveIndex(idx >= 0 ? idx : 0);
  }, [open, country, filtered]);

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
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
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
    triggerRef.current?.focus();
  };

  const dialLabel = selected.dial;

  const picker = open ? (
    mobileSheet ? (
      createPortal(
        <div className="fixed inset-0 z-[200] flex flex-col justify-end md:hidden" role="presentation">
          <button
            type="button"
            aria-label={uiIsEn ? 'Close country list' : 'إغلاق قائمة الدول'}
            className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={sheetTitleId}
            className="relative mobile-sheet-enter flex flex-col max-h-[min(80dvh,540px)] rounded-t-2xl border border-[var(--color-border)] bg-white dark:bg-[#241C14] shadow-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[var(--color-border)]" />
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--color-border)] shrink-0">
              <h2 id={sheetTitleId} className="text-sm font-extrabold text-[var(--color-ink)]">
                {uiIsEn ? 'Country code' : 'رمز الدولة'}
              </h2>
              <button
                type="button"
                aria-label={uiIsEn ? 'Close' : 'إغلاق'}
                className="h-9 w-9 flex items-center justify-center rounded-lg text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[#33271C] cursor-pointer transition-colors"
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
              activeIndex={activeIndex}
              setActiveIndex={setActiveIndex}
              autoFocusSearch={false}
              isEn={uiIsEn}
              onPick={pickCountry}
            />
          </div>
        </div>,
        document.body,
      )
    ) : (
      <div
        dir={uiIsEn ? 'ltr' : 'rtl'}
        className="hidden md:flex absolute z-[60] top-full mt-1.5 start-0 w-[min(20.5rem,calc(100vw-2rem))] max-h-72 flex-col overflow-hidden bg-white dark:bg-[#241C14] border border-[#E5DDD0] dark:border-[#423222] rounded-xl shadow-[0_14px_34px_-14px_rgba(78,59,41,0.22)] dark:shadow-[0_16px_38px_-12px_rgba(0,0,0,0.55)]"
      >
        <CountryPickerList
          listId={listId}
          search={search}
          setSearch={setSearch}
          filtered={filtered}
          country={country}
          activeIndex={activeIndex}
          setActiveIndex={setActiveIndex}
          autoFocusSearch
          isEn={uiIsEn}
          onPick={pickCountry}
        />
      </div>
    )
  ) : null;

  return (
    <div
      ref={wrapRef}
      dir="ltr"
      className="rifad-intl-phone relative flex h-12 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#1E1711] focus-within:border-[#C79A54] focus-within:ring-2 focus-within:ring-[#C79A54]/20 transition-colors"
      data-testid="intl-phone-field"
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-label={
          uiIsEn
            ? `Country ${selected.name} ${dialLabel}`
            : `الدولة ${selected.name} ${dialLabel}`
        }
        onClick={() => setOpen((v) => !v)}
        dir="ltr"
        className="flex items-center gap-2 shrink-0 px-3 border-e border-[var(--color-border)] h-full rounded-s-xl text-xs font-bold text-[var(--color-ink)] hover:bg-[#FAF8F4] dark:hover:bg-[#2B2118] cursor-pointer disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C79A54]"
      >
        <PhoneCountryFlagSvg code={selected.code} />
        <span className="font-mono text-[11px] sm:text-xs text-[var(--color-ink)]" aria-hidden="true">
          {selected.code}
        </span>
        <span dir="ltr" className="tabular-nums text-[var(--color-ink)] font-semibold text-[13px]">
          {dialLabel}
        </span>
        <ChevronDown
          size={14}
          className={`text-[var(--color-muted)] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <div dir="ltr" className="flex flex-1 min-w-0 items-center gap-2.5 px-3">
        <Phone
          size={15}
          className="shrink-0 text-[var(--color-muted)] pointer-events-none"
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
          className={`flex-1 min-w-0 h-full bg-transparent text-base sm:text-sm text-[var(--color-ink)] text-left placeholder:text-[var(--color-muted)]/70 focus:outline-none tabular-nums ${inputClassName}`}
        />
      </div>

      {picker}
    </div>
  );
}