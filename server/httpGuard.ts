const BLOCKED_SEGMENTS = new Set([
  'data',
  'backups',
  'uploads',
  'server',
  'docs',
  'logs',
  'scripts',
  'finalproje',
  '_marai_admin_design',
  '.git',
  '.github',
  '.cursor',
  '@fs',
]);

function blockedFileName(name: string): boolean {
  const n = name.toLowerCase();
  if (!n) return false;
  if (
    n === 'package.json' ||
    n === 'package-lock.json' ||
    n === 'server.ts' ||
    n === 'server.js' ||
    n === 'yarn.lock' ||
    n === 'pnpm-lock.yaml' ||
    n === 'mirbah-demo-results.json'
  ) {
    return true;
  }
  if (n.startsWith('.env')) return true;
  if (n.endsWith('.log') || n.endsWith('.sqlite') || n.endsWith('.sqlite3') || n.endsWith('.db')) {
    return true;
  }
  if (
    n.includes('credential') ||
    n.includes('demo-password') ||
    n.includes('demo_password') ||
    n.includes('demo-accounts')
  ) {
    return true;
  }
  return false;
}

function fullyDecode(input: string): string {
  let current = input;
  for (let i = 0; i < 3; i += 1) {
    if (current.includes('\0') || current.toLowerCase().includes('%00')) return current;
    try {
      const next = decodeURIComponent(current);
      if (next === current) return current;
      current = next;
    } catch {
      return current;
    }
  }
  return current;
}

/**
 * True when a browser URL is asking for project files that must never be served:
 * data, backups, raw uploads, server source, env files, git, logs, database files,
 * demo credential files, audit/private docs, package manifests, nested legacy trees,
 * and Vite `/@fs` filesystem URLs. Frontend modules, CSS, images, and fonts stay allowed.
 */
export function isBlockedDirectRequest(rawUrl: string): boolean {
  const raw = (rawUrl || '').split('?')[0]?.split('#')[0] ?? '';
  if (!raw) return false;
  if (raw.includes('\0') || raw.toLowerCase().includes('%00')) return true;

  const decoded = fullyDecode(raw);
  if (decoded.includes('\0') || decoded.toLowerCase().includes('%00')) return true;
  const slashed = decoded.replace(/\\/g, '/');
  const lower = slashed.toLowerCase();
  if (lower.startsWith('/@fs') || lower.startsWith('@fs') || lower.includes('/@fs')) return true;

  const parts: string[] = [];
  for (const segment of slashed.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (parts.length === 0) return true;
      parts.pop();
      continue;
    }
    parts.push(segment);
  }

  for (const segment of parts) {
    const name = segment.toLowerCase();
    if (BLOCKED_SEGMENTS.has(name)) return true;
    if (blockedFileName(name)) return true;
    if (/^[a-z]:$/i.test(segment)) return true;
  }
  return false;
}

export function isAllowedHostHeader(
  hostHeader: string | undefined,
  allowedOrigins: readonly string[]
): boolean {
  if (!hostHeader) return false;
  const host = hostHeader.trim().toLowerCase();
  if (!host || /[\s/\\@,]/.test(host)) return false;
  for (const origin of allowedOrigins) {
    try {
      if (new URL(origin).host.toLowerCase() === host) return true;
    } catch {
      // Skip a malformed configured origin; loadConfig rejects those at startup.
    }
  }
  return false;
}

export function hostnamesFromOrigins(origins: readonly string[]): string[] {
  const names = new Set<string>();
  for (const origin of origins) {
    try {
      const hostname = new URL(origin).hostname;
      if (hostname) names.add(hostname);
    } catch {
      // ignore
    }
  }
  return [...names];
}
