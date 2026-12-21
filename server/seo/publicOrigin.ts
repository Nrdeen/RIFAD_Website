import type { AppConfig } from '../config';

/** Canonical public origin from APP_URL only — never from Host header. */
export function resolvePublicSeoOrigin(config: AppConfig): string | null {
  return config.appOrigin;
}

export function absoluteSeoUrl(origin: string | null, pathname: string): string | null {
  if (!origin) return null;
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${origin.replace(/\/$/, '')}${path}`;
}