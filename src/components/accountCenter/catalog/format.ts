/**
 * Preview-only compatibility shim.
 * The upstream GitHub repo (Nrdeen/tasmem) did not include src/components/accountCenter/data/.
 * Do NOT overwrite your original production file when integrating the hero redesign.
 */
export function formatNumber(value: number, lang: 'ar' | 'en' = 'ar'): string {
  return Number.isFinite(value)
    ? value.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US')
    : '0';
}

export function formatSar(value: number, lang: 'ar' | 'en' = 'ar'): string {
  const num = formatNumber(value, lang);
  return lang === 'ar' ? `${num} ر.س` : `${num} SAR`;
}
