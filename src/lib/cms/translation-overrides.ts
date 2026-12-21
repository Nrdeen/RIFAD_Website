import { isPublicTranslationKey } from './translation-keys';

type Overrides = Record<string, { ar: string; en: string }>;

let current: Overrides = {};
let serialized = '{}';
const listeners = new Set<() => void>();

/** Published translation overrides, shared with the i18n provider without prop drilling. */
export function setTranslationOverrides(next: Overrides | null | undefined): void {
  const clean: Overrides = {};
  for (const [key, value] of Object.entries(next || {})) {
    if (isPublicTranslationKey(key) && value && (value.ar || value.en)) clean[key] = { ar: value.ar || '', en: value.en || '' };
  }
  const nextSerialized = JSON.stringify(clean);
  if (nextSerialized === serialized) return;
  current = clean;
  serialized = nextSerialized;
  for (const listener of listeners) listener();
}

export function subscribeTranslationOverrides(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTranslationOverrides(): Overrides {
  return current;
}

export function applyTranslationOverrides<T extends object>(bundle: T, overrides: Overrides, lang: 'ar' | 'en'): T {
  const keys = Object.keys(overrides);
  if (!keys.length) return bundle;
  const out = { ...bundle } as Record<string, unknown>;
  for (const key of keys) {
    const value = overrides[key]?.[lang];
    if (value && typeof out[key] === 'string') out[key] = value;
  }
  return out as T;
}
