import fs from 'node:fs';
import path from 'node:path';
import { createDefaultDoc } from '../../../src/lib/cms/defaults';
import { applyHelpContentTokens, publishedHelpArticles, publishedHelpFaqs } from '../../../src/lib/cms/help-center';
import type { HelpArticle, HelpCenterDoc } from '../../../src/lib/cms/types';
import type { PlatformKnowledgeEntry } from './ragLexical';

const CMS_STORE_PATH = path.join(process.cwd(), 'data', 'cms-store.json');

let cache: { mtimeMs: number; doc: HelpCenterDoc } | null = null;

function readPublishedHelpCenterDoc(): HelpCenterDoc {
  const fallback = createDefaultDoc('helpCenter');
  try {
    const stat = fs.statSync(CMS_STORE_PATH);
    if (cache && cache.mtimeMs === stat.mtimeMs) {
      return cache.doc;
    }
    const raw = JSON.parse(fs.readFileSync(CMS_STORE_PATH, 'utf8')) as {
      documents?: Record<string, { published?: unknown }>;
    };
    const published = raw.documents?.helpCenter?.published;
    if (published && typeof published === 'object') {
      const doc = published as HelpCenterDoc;
      cache = { mtimeMs: stat.mtimeMs, doc };
      return doc;
    }
  } catch {
    // use defaults
  }
  cache = { mtimeMs: -1, doc: fallback };
  return fallback;
}

function articleBody(article: HelpArticle, commissionRatePercent: number): { ar: string; en: string } {
  const sectionText = (locale: 'ar' | 'en') =>
    article.sections
      .flatMap((s) => [locale === 'ar' ? s.heading.ar : s.heading.en, ...(locale === 'ar' ? s.paragraphs.ar : s.paragraphs.en)])
      .filter(Boolean)
      .join('\n');
  const stepText = (locale: 'ar' | 'en') =>
    article.steps
      .map((s) => `${locale === 'ar' ? s.title.ar : s.title.en}: ${locale === 'ar' ? s.body.ar : s.body.en}`)
      .join('\n');
  const tokens = { commissionRatePercent };
  const ar = applyHelpContentTokens(
    [article.description.ar, sectionText('ar'), stepText('ar')].filter(Boolean).join('\n'),
    tokens
  );
  const en = applyHelpContentTokens(
    [article.description.en, sectionText('en'), stepText('en')].filter(Boolean).join('\n'),
    tokens
  );
  return { ar, en };
}

export function helpCenterKnowledgeEntries(commissionRatePercent = 0): PlatformKnowledgeEntry[] {
  const doc = readPublishedHelpCenterDoc();
  const nowMs = Date.now();
  const out: PlatformKnowledgeEntry[] = [];

  for (const article of publishedHelpArticles(doc, nowMs)) {
    const body = articleBody(article, commissionRatePercent);
    out.push({
      id: `help_${article.id}`,
      route: `/help/a/${article.slug}`,
      access: 'public',
      titleAr: article.title.ar,
      titleEn: article.title.en,
      bodyAr: body.ar,
      bodyEn: body.en,
      sourceRef: 'cms:helpCenter',
    });
  }

  for (const faq of publishedHelpFaqs(doc, nowMs)) {
    out.push({
      id: `help_faq_${faq.id}`,
      route: '/help',
      access: 'public',
      titleAr: faq.question.ar,
      titleEn: faq.question.en,
      bodyAr: applyHelpContentTokens(faq.answer.ar, { commissionRatePercent }),
      bodyEn: applyHelpContentTokens(faq.answer.en, { commissionRatePercent }),
      sourceRef: 'cms:helpCenter:faq',
    });
  }

  return out;
}