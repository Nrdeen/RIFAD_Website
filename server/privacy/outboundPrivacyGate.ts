const SAUDI_MOBILE = /(?:\+966|00966|966)?[\s-]?0?5\d[\s-]?\d{3}[\s-]?\d{4}/g;
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const NATIONAL_ID_LIKE = /\b[12]\d{9}\b/g;

export class PrivacyOutboundBlockedError extends Error {
  readonly code = 'privacy_outbound_blocked';
  readonly reasons: string[];

  constructor(reasons: string[]) {
    super(`Outbound AI payload blocked: ${reasons.join(', ')}`);
    this.name = 'PrivacyOutboundBlockedError';
    this.reasons = reasons;
  }
}

function redactPatterns(text: string): { text: string; redactions: string[] } {
  const redactions: string[] = [];
  let out = text;
  for (const [label, re] of [
    ['saudi_mobile', SAUDI_MOBILE],
    ['email', EMAIL],
    ['national_id_like', NATIONAL_ID_LIKE],
  ] as const) {
    if (re.test(out)) {
      redactions.push(label);
      out = out.replace(re, `[REDACTED_${label.toUpperCase()}]`);
      re.lastIndex = 0;
    }
  }
  return { text: out, redactions };
}

function scrubUnknown(value: unknown, path: string, reasons: string[]): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    const { text, redactions } = redactPatterns(value);
    if (redactions.length) reasons.push(`${path}:${redactions.join('+')}`);
    return text;
  }
  if (Array.isArray(value)) {
    return value.map((v, i) => scrubUnknown(v, `${path}[${i}]`, reasons));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'apiKey' || k === 'api_key' || k === 'authorization') {
        reasons.push(`${path}.${k}:secret_field`);
        continue;
      }
      out[k] = scrubUnknown(v, `${path}.${k}`, reasons);
    }
    return out;
  }
  return value;
}

/**
 * Minimizes outbound provider payloads. Throws when non-minimizable secrets appear.
 */
export function applyOutboundPrivacyGate<T>(payload: T): T {
  const reasons: string[] = [];
  const scrubbed = scrubUnknown(payload, 'root', reasons) as T;
  if (reasons.some((r) => r.endsWith(':secret_field'))) {
    throw new PrivacyOutboundBlockedError(reasons);
  }
  return scrubbed;
}