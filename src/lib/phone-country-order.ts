import type { CountryCode } from './phone-e164';

/** Gulf states pinned to top of country selector (RIFAD-016B). */
export const GULF_PHONE_COUNTRIES: readonly CountryCode[] = [
  'SA',
  'AE',
  'KW',
  'BH',
  'OM',
  'QA',
] as const;

export type PhoneCountryRow = {
  code: CountryCode;
  dial: string;
  name: string;
  nameEn: string;
  flag: string;
};

export function sortPhoneCountriesWithGulfPin(
  countries: PhoneCountryRow[],
): PhoneCountryRow[] {
  const pinSet = new Set<string>(GULF_PHONE_COUNTRIES);
  const pinned: PhoneCountryRow[] = [];
  const rest: PhoneCountryRow[] = [];
  for (const c of countries) {
    if (pinSet.has(c.code)) pinned.push(c);
    else rest.push(c);
  }
  pinned.sort(
    (a, b) =>
      GULF_PHONE_COUNTRIES.indexOf(a.code as CountryCode) -
      GULF_PHONE_COUNTRIES.indexOf(b.code as CountryCode),
  );
  return [...pinned, ...rest];
}