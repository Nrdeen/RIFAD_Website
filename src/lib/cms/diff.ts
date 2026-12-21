export interface CmsDiffEntry {
  path: string;
  before: string;
  after: string;
  kind: 'added' | 'removed' | 'changed';
}

function flatten(value: unknown, prefix: string, out: Map<string, string>, depth = 0) {
  if (depth > 16) return;
  if (value === null || value === undefined) {
    out.set(prefix || '(root)', '');
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) out.set(prefix, '[]');
    value.forEach((v, i) => {
      const id = v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'string' ? (v as { id: string }).id : String(i);
      flatten(v, `${prefix}[${id}]`, out, depth + 1);
    });
    return;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) out.set(prefix, '{}');
    for (const [k, v] of entries) flatten(v, prefix ? `${prefix}.${k}` : k, out, depth + 1);
    return;
  }
  out.set(prefix, String(value));
}

/** Field-level differences between two document versions (array items keyed by `id` when present). */
export function diffDocs(before: unknown, after: unknown, limit = 500): CmsDiffEntry[] {
  const a = new Map<string, string>();
  const b = new Map<string, string>();
  flatten(before, '', a);
  flatten(after, '', b);
  const out: CmsDiffEntry[] = [];
  const keys = new Set([...a.keys(), ...b.keys()]);
  for (const key of keys) {
    const va = a.get(key);
    const vb = b.get(key);
    if (va === vb) continue;
    out.push({
      path: key,
      before: va ?? '',
      after: vb ?? '',
      kind: va === undefined ? 'added' : vb === undefined ? 'removed' : 'changed',
    });
    if (out.length >= limit) break;
  }
  return out.sort((x, y) => x.path.localeCompare(y.path));
}
