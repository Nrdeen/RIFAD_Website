import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wrapNewsletterHtml } from '../server/newsletter/brandTemplate.ts';
import { writeReportPdf } from '../server/admin/reports/reportGenerators.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-official-logo-final-adoption/samples');
fs.mkdirSync(OUT, { recursive: true });

const html = wrapNewsletterHtml('<p dir="rtl">عينة اصطناعية — لا بيانات حية.</p>', {
  locale: 'ar',
  brand: { nameAr: 'رِفاد', nameEn: 'RIFAD', logoUrl: 'https://example.invalid/assets/brand/rifad-official-logo-256.png' },
});
fs.writeFileSync(path.join(OUT, 'newsletter-mock-ar.html'), html, 'utf8');

const snapshot = {
  schemaVersion: 1,
  reportType: 'financial_summary',
  locale: 'ar',
  titleAr: 'تقرير اصطناعي',
  titleEn: 'Synthetic report',
  disclaimers: { ar: 'بيانات اصطناعية للتحقق البصري فقط.', en: 'Synthetic visual verification only.' },
  periodBounds: { labelRiyadh: { start: '2026-01-01', end: '2026-01-31' } },
  analytics: { metrics: [{ labelAr: 'مؤشر', labelEn: 'Metric', value: 0 }] },
  financialTotals: { totalCommissionSar: 0 },
  reconciliation: { checksum: 'mock-checksum' },
};

await writeReportPdf(snapshot, path.join(OUT, 'report-mock-ar.pdf'));
console.log('Wrote', OUT);