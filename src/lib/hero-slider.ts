export const HERO_AUTOPLAY_INTERVAL_MS = 3500;
export const HERO_COPY_AUTOPLAY_INTERVAL_MS = 3500;
export const HOME_HERO_AUTOPLAY_INTERVAL_MS = 8200;

export type HeroStepDirection = 'next' | 'prev' | 'first' | 'last';

export function stepHeroSlide(
  current: number,
  total: number,
  direction: HeroStepDirection
): number {
  if (total <= 0) return 0;
  if (direction === 'first') return 0;
  if (direction === 'last') return total - 1;
  const delta = direction === 'next' ? 1 : -1;
  return (((current + delta) % total) + total) % total;
}

export function resolveHeroKeyAction(
  key: string,
  dir: 'rtl' | 'ltr'
): HeroStepDirection | null {
  if (key === 'Home') return 'first';
  if (key === 'End') return 'last';
  if (key === 'ArrowRight') {
    return dir === 'rtl' ? 'prev' : 'next';
  }
  if (key === 'ArrowLeft') {
    return dir === 'rtl' ? 'next' : 'prev';
  }
  return null;
}

export function resolveHeroSwipeDirection(
  deltaX: number,
  deltaY: number,
  minDistance = 40
): HeroStepDirection | null {
  if (Math.abs(deltaX) < minDistance || Math.abs(deltaX) <= Math.abs(deltaY)) {
    return null;
  }
  return deltaX < 0 ? 'next' : 'prev';
}
