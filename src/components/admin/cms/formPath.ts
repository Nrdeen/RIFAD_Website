import type { CmsValidationIssue } from '../../../lib/cms/types';

export type FormPath = ReadonlyArray<string | number>;

/** Same notation the server sanitizer uses for issue paths: `items[0].headline.ar`. */
export function pathToString(path: FormPath): string {
  let out = '';
  for (const seg of path) {
    if (typeof seg === 'number') out += `[${seg}]`;
    else out += out ? `.${seg}` : seg;
  }
  return out;
}

export function getIn(value: unknown, path: FormPath): unknown {
  let cur: unknown = value;
  for (const seg of path) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string | number, unknown>)[seg as string];
  }
  return cur;
}

export function setIn<T>(root: T, path: FormPath, next: unknown): T {
  if (!path.length) return next as T;
  const [head, ...rest] = path;
  if (typeof head === 'number') {
    const copy = Array.isArray(root) ? root.slice() : [];
    copy[head] = setIn(copy[head], rest, next);
    return copy as unknown as T;
  }
  const obj = (root && typeof root === 'object' ? root : {}) as Record<string, unknown>;
  return { ...obj, [head]: setIn(obj[head], rest, next) } as T;
}

export function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Issues reported for this exact field or anything nested inside it. */
export function issuesAt(issues: CmsValidationIssue[], path: FormPath): CmsValidationIssue[] {
  const key = pathToString(path);
  if (!key) return [];
  return issues.filter(
    (issue) => issue.path === key || issue.path.startsWith(`${key}.`) || issue.path.startsWith(`${key}[`)
  );
}

export function newLocalId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}
