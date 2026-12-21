import { isValidImageRef } from './assets';
import { validateLinkTarget } from './links';
import type { BilingualBlocks, RichBlock, RichInline } from './types';

/**
 * Structured rich text: blocks of typed nodes with inline runs (bold/italic/link).
 * Never stored or rendered as HTML, so stored XSS is structurally impossible.
 */

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
export const MAX_BLOCKS = 120;
const MAX_RUNS = 200;
const MAX_RUN_TEXT = 4000;
const MAX_LIST_ITEMS = 60;

export interface RichTextIssue {
  path: string;
  message: string;
}

function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS_RE, '').slice(0, max);
}

export function sanitizeInlines(raw: unknown, path: string, issues: RichTextIssue[]): RichInline[] {
  if (!Array.isArray(raw)) return [];
  const out: RichInline[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_RUNS; i++) {
    const run = raw[i] as Record<string, unknown> | null;
    if (!run || typeof run !== 'object') continue;
    const t = cleanText(run.t, MAX_RUN_TEXT);
    if (!t) continue;
    const next: RichInline = { t };
    if (run.b === true) next.b = true;
    if (run.i === true) next.i = true;
    if (run.href !== undefined && run.href !== '') {
      const link = validateLinkTarget(run.href, { allowEmpty: true, allowExternal: true, allowActions: [] });
      if (link.ok && link.value) next.href = link.value;
      else issues.push({ path: `${path}[${i}].href`, message: link.ok ? 'رابط فارغ' : link.error });
    }
    out.push(next);
  }
  return out;
}

export function sanitizeBlocks(raw: unknown, path: string, issues: RichTextIssue[]): RichBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: RichBlock[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_BLOCKS; i++) {
    const block = raw[i] as Record<string, unknown> | null;
    const p = `${path}[${i}]`;
    if (!block || typeof block !== 'object') continue;
    switch (block.type) {
      case 'heading': {
        const text = sanitizeInlines(block.text, `${p}.text`, issues);
        if (text.length) out.push({ type: 'heading', level: block.level === 3 ? 3 : 2, text });
        break;
      }
      case 'paragraph': {
        const text = sanitizeInlines(block.text, `${p}.text`, issues);
        if (text.length) out.push({ type: 'paragraph', text });
        break;
      }
      case 'list': {
        const items = Array.isArray(block.items)
          ? block.items
              .slice(0, MAX_LIST_ITEMS)
              .map((item, idx) => sanitizeInlines(item, `${p}.items[${idx}]`, issues))
              .filter((item) => item.length > 0)
          : [];
        if (items.length) out.push({ type: 'list', ordered: block.ordered === true, items });
        break;
      }
      case 'image': {
        const image = typeof block.image === 'string' ? block.image.trim() : '';
        if (!image || !isValidImageRef(image)) {
          issues.push({ path: `${p}.image`, message: 'يجب اختيار صورة معتمدة من مكتبة الوسائط' });
          break;
        }
        out.push({
          type: 'image',
          image,
          alt: cleanText(block.alt, 200).trim(),
          caption: cleanText(block.caption, 300).trim(),
        });
        break;
      }
      case 'notice': {
        const text = sanitizeInlines(block.text, `${p}.text`, issues);
        const tone = block.tone === 'warning' || block.tone === 'success' ? block.tone : 'info';
        if (text.length) out.push({ type: 'notice', tone, text });
        break;
      }
      default:
        issues.push({ path: p, message: 'نوع عنصر محتوى غير مدعوم' });
    }
  }
  return out;
}

export function sanitizeBilingualBlocks(raw: unknown, path: string, issues: RichTextIssue[]): BilingualBlocks {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    ar: sanitizeBlocks(obj.ar, `${path}.ar`, issues),
    en: sanitizeBlocks(obj.en, `${path}.en`, issues),
  };
}

export function inlinesToPlain(runs: RichInline[]): string {
  return runs.map((r) => r.t).join('');
}

export function blocksToPlainText(blocks: RichBlock[]): string {
  return blocks
    .map((b) => {
      if (b.type === 'list') return b.items.map(inlinesToPlain).join('\n');
      if (b.type === 'image') return [b.alt, b.caption].filter(Boolean).join(' ');
      return inlinesToPlain(b.text);
    })
    .join('\n');
}

/**
 * Editor convenience markup → inline runs: **bold**, *italic*, [label](/path or https://…).
 * The server re-validates every run, so this parser is not a security boundary.
 */
export function parseInlineMarkup(text: string): RichInline[] {
  const runs: RichInline[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) runs.push({ t: text.slice(last, m.index) });
    if (m[1] !== undefined) runs.push({ t: m[1], b: true });
    else if (m[2] !== undefined) runs.push({ t: m[2], i: true });
    else if (m[3] !== undefined) runs.push({ t: m[3], href: m[4] });
    last = m.index + m[0].length;
  }
  if (last < text.length) runs.push({ t: text.slice(last) });
  return runs.filter((r) => r.t.length > 0);
}

export function inlinesToMarkup(runs: RichInline[]): string {
  return runs
    .map((r) => {
      if (r.href) return `[${r.t}](${r.href})`;
      if (r.b) return `**${r.t}**`;
      if (r.i) return `*${r.t}*`;
      return r.t;
    })
    .join('');
}

export function emptyBilingualBlocks(): BilingualBlocks {
  return { ar: [], en: [] };
}
