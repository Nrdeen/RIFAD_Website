export interface TrustedOriginInput {
  originHeader?: string | null;
  hostHeader?: string | null;
  forwardedHost?: string | null;
  forwardedProto?: string | null;
  /** True only when the TCP socket itself is TLS. Not X-Forwarded-Proto. */
  socketEncrypted: boolean;
  /** When false, forwarded headers are ignored even if the caller passed them. */
  trustProxy: boolean;
  allowedOrigins: readonly string[];
  /** Canonical APP_URL origin, already parsed. */
  appOrigin: string | null;
}

function firstHeaderValue(value: string | null | undefined): string {
  if (!value) return '';
  return value.split(',')[0]?.trim() || '';
}

function safeHost(host: string): string | null {
  const trimmed = host.trim();
  if (!trimmed) return null;
  if (/[\s/@\\]/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Origin used for OAuth redirects and callback postMessage.
 * Returns an allow-listed origin or the canonical APP_URL. Never echoes an
 * untrusted Host or X-Forwarded-* value.
 */
export function resolveTrustedRequestOrigin(input: TrustedOriginInput): string {
  const allowed = new Set(input.allowedOrigins);

  const originHeader = input.originHeader?.trim() || '';
  if (originHeader && allowed.has(originHeader)) return originHeader;

  const forwardedHost = input.trustProxy ? safeHost(firstHeaderValue(input.forwardedHost)) : null;
  const host = forwardedHost || safeHost(input.hostHeader || '');
  let proto: 'http' | 'https' = input.socketEncrypted ? 'https' : 'http';
  if (input.trustProxy) {
    const forwardedProto = firstHeaderValue(input.forwardedProto).toLowerCase();
    if (forwardedProto === 'https') proto = 'https';
    else if (forwardedProto === 'http') proto = 'http';
  }

  if (host) {
    const candidate = `${proto}://${host}`;
    if (allowed.has(candidate)) return candidate;
  }

  if (input.appOrigin && allowed.has(input.appOrigin)) return input.appOrigin;
  for (const item of input.allowedOrigins) {
    if (allowed.has(item)) return item;
  }
  return 'http://127.0.0.1';
}
