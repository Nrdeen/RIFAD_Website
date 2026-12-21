import React, { Fragment, type ReactNode } from 'react';

interface SafeMarkdownProps {
  content: string;
}

function isSafeHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-bold text-[#1A140D] dark:text-[#F5EFE4]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          dir="ltr"
          className="rounded-md bg-[#F3ECE0] dark:bg-[#2C2015] px-1.5 py-0.5 font-mono text-[12px] text-[#7A582B] dark:text-[#E6C891]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](');
      const label = sep !== -1 ? token.slice(1, sep) : token;
      const href = sep !== -1 ? token.slice(sep + 2, -1) : '';
      if (isSafeHref(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noopener noreferrer nofollow' : undefined}
            className="font-bold text-[#7A582B] dark:text-[#E6C891] underline underline-offset-2 hover:opacity-80"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(<span key={key}>{label}</span>);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

export function SafeMarkdown({ content }: SafeMarkdownProps) {
  const normalized = content.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: ReactNode[] = [];

  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`blk-${blockIdx++}`}
          dir="ltr"
          className="my-2 overflow-x-auto rounded-xl border border-[#E7E2DB] dark:border-[#3E2E1E] bg-[#FBFAF8] dark:bg-[#16100A] p-3 font-mono text-[12px] text-left"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'font-display text-[15px] font-extrabold text-[#1A140D] dark:text-[#F5EFE4] mt-2 mb-1'
          : 'font-display text-[14px] font-bold text-[#1A140D] dark:text-[#F5EFE4] mt-2 mb-1';
      blocks.push(
        <p key={`blk-${blockIdx++}`} className={cls}>
          {renderInline(text, `h-${blockIdx}`)}
        </p>
      );
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(
        <hr
          key={`blk-${blockIdx++}`}
          className="my-2 border-[#E7E2DB] dark:border-[#3E2E1E]"
        />
      );
      i += 1;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul
          key={`blk-${blockIdx++}`}
          className="my-1.5 list-disc ps-5 space-y-1 text-[13.5px] leading-relaxed"
        >
          {items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInline(item, `ul-${blockIdx}-${itemIdx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol
          key={`blk-${blockIdx++}`}
          className="my-1.5 list-decimal ps-5 space-y-1 text-[13.5px] leading-relaxed"
        >
          {items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInline(item, `ol-${blockIdx}-${itemIdx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`blk-${blockIdx++}`}
          className="my-2 border-s-2 border-[#C79A54] ps-3 text-[13px] text-[#5C5348] dark:text-[#CBBCA4]"
        >
          {quoteLines.map((ql, qIdx) => (
            <Fragment key={qIdx}>
              {renderInline(ql, `q-${blockIdx}-${qIdx}`)}
              {qIdx < quoteLines.length - 1 && <br />}
            </Fragment>
          ))}
        </blockquote>
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>')
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`blk-${blockIdx++}`} className="my-1 leading-relaxed">
        {paraLines.map((pl, pIdx) => (
          <Fragment key={pIdx}>
            {renderInline(pl, `p-${blockIdx}-${pIdx}`)}
            {pIdx < paraLines.length - 1 && <br />}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
