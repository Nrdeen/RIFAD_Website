export const MODAL_FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getFocusTrapTargetIndex({
  activeIndex,
  currentIndex,
  totalFocusable,
  shiftKey,
}: {
  activeIndex?: number;
  currentIndex?: number;
  totalFocusable: number;
  shiftKey: boolean;
}): number | null {
  if (totalFocusable <= 0) return null;
  const idx = activeIndex ?? currentIndex ?? -1;
  if (idx < 0 || idx >= totalFocusable) {
    return shiftKey ? totalFocusable - 1 : 0;
  }
  if (shiftKey) {
    return idx === 0 ? totalFocusable - 1 : idx - 1;
  }
  return idx === totalFocusable - 1 ? 0 : idx + 1;
}

export function stepLightboxIndex(
  currentIndex: number,
  total: number,
  direction: 'next' | 'prev'
): number {
  if (total <= 0) return 0;
  const delta = direction === 'next' ? 1 : -1;
  return (((currentIndex + delta) % total) + total) % total;
}

export function resolveMarketplaceWebp(src: string | undefined | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed.startsWith('/src/assets/images/')) return null;
  if (!/\.(jpg|jpeg|png)$/i.test(trimmed)) return null;
  // Known generated assets with .webp counterparts
  const base = trimmed.replace(/\.(jpg|jpeg|png)$/i, '');
  const hasWebpCounterpart =
    base.includes('/breed_') || base.includes('/hero_') || base.includes('/saudi_sheep_mascot_');
  return hasWebpCounterpart ? `${base}.webp` : null;
}
