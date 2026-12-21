import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { BRAND_LOGO } from '../../../src/lib/brand';
import type { AdminReportFormat } from './reportTypes';
import type { AdminReportSnapshot } from './reportTypes';
import { csvRow, sanitizeSpreadsheetCell } from './reportFormulaSafe';

function publicBrandAsset(relPath: string): string {
  return path.join(process.cwd(), 'public', relPath.replace(/^\//, ''));
}

const BRAND_DARK = '#4E3B29';
const BRAND_GOLD = '#C79A54';

function titleForSnapshot(s: AdminReportSnapshot): string {
  return s.locale === 'en' ? s.titleEn : s.titleAr;
}

function disclaimerForSnapshot(s: AdminReportSnapshot): string {
  return s.locale === 'en' ? s.disclaimers.en : s.disclaimers.ar;
}

function metricRows(s: AdminReportSnapshot): Array<[string, string | number]> {
  const rows: Array<[string, string | number]> = [];
  const pick = s.analytics.metrics.slice(0, 24);
  for (const m of pick) {
    const label = s.locale === 'en' ? m.labelEn : m.labelAr;
    rows.push([label, m.value ?? '—']);
  }
  rows.push([
    s.locale === 'en' ? 'Commission total (SAR)' : 'إجمالي العمولات (ر.س)',
    s.financialTotals.totalCommissionSar,
  ]);
  rows.push([
    s.locale === 'en' ? 'Reconciliation checksum' : 'بصمة التسوية',
    s.reconciliation.checksum,
  ]);
  return rows;
}

export async function writeReportCsv(snapshot: AdminReportSnapshot, filePath: string): Promise<void> {
  const lines: string[] = ['\uFEFF'];
  lines.push(csvRow(['section', 'key', 'value']));
  lines.push(csvRow(['meta', 'reportType', snapshot.reportType]));
  lines.push(csvRow(['meta', 'schemaVersion', snapshot.schemaVersion]));
  lines.push(csvRow(['meta', 'checksum', snapshot.reconciliation.checksum]));
  for (const [k, v] of metricRows(snapshot)) {
    lines.push(csvRow(['metric', sanitizeSpreadsheetCell(k), v]));
  }
  if (snapshot.brief) {
    for (const sec of snapshot.brief.sectionsV2) {
      const body = snapshot.locale === 'en' ? sec.bodyEn : sec.bodyAr;
      lines.push(csvRow(['brief', sec.id, body.slice(0, 500)]));
    }
  }
  lines.push(csvRow(['disclaimer', 'text', disclaimerForSnapshot(snapshot)]));
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

export async function writeReportXlsx(snapshot: AdminReportSnapshot, filePath: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'RIFAD Admin Reports';
  const ws = wb.addWorksheet(snapshot.locale === 'en' ? 'Summary' : 'ملخص');
  const logoPath = publicBrandAsset(BRAND_LOGO.png256);
  if (fs.existsSync(logoPath)) {
    const logoId = wb.addImage({ filename: logoPath, extension: 'png' });
    ws.addImage(logoId, { tl: { col: 0, row: 0 }, ext: { width: 220, height: 56 } });
    ws.getRow(1).height = 44;
    ws.addRow([]);
    ws.addRow([]);
    ws.addRow([]);
  }
  ws.views = [{ state: 'frozen', ySplit: 5 }];
  ws.addRow([
    snapshot.locale === 'en' ? 'Metric' : 'المؤشر',
    snapshot.locale === 'en' ? 'Value' : 'القيمة',
  ]);
  for (const [k, v] of metricRows(snapshot)) {
    ws.addRow([sanitizeSpreadsheetCell(k), v]);
  }
  const totalRow = ws.addRow([
    snapshot.locale === 'en' ? 'TOTAL COMMISSION SAR' : 'إجمالي العمولات',
    snapshot.financialTotals.totalCommissionSar,
  ]);
  totalRow.font = { bold: true };
  ws.getColumn(1).width = 42;
  ws.getColumn(2).width = 24;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  await wb.xlsx.writeFile(filePath);
}

export async function writeReportPdf(snapshot: AdminReportSnapshot, filePath: string): Promise<void> {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.rect(0, 0, doc.page.width, 72).fill(BRAND_DARK);
    const logoPath = publicBrandAsset(BRAND_LOGO.png256);
    const reportsTag =
      snapshot.locale === 'en' ? 'Intelligent Reports Center' : 'مركز التقارير الذكية';
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 48, 12, { width: 148 });
      doc.fillColor(BRAND_GOLD).fontSize(11).text(reportsTag, 48, 52);
    } else {
      doc.fillColor(BRAND_GOLD).fontSize(11).text(reportsTag, 48, 28);
    }
    doc.fillColor(BRAND_DARK).fontSize(16).text(titleForSnapshot(snapshot), 48, 96, { align: 'right' });
    doc.fontSize(10).fillColor('#333').text(
      `${snapshot.periodBounds.labelRiyadh.start} — ${snapshot.periodBounds.labelRiyadh.end}`,
      { align: 'right' }
    );
    doc.moveDown();
    doc.fillColor(BRAND_GOLD).fontSize(12).text(snapshot.locale === 'en' ? 'KPI snapshot' : 'لقطة المؤشرات');
    doc.fillColor('#222').fontSize(9);
    for (const [k, v] of metricRows(snapshot).slice(0, 18)) {
      doc.text(`${k}: ${v}`, { align: snapshot.locale === 'ar' ? 'right' : 'left' });
    }
    doc.moveDown();
    doc.fillColor('#666').fontSize(8).text(disclaimerForSnapshot(snapshot), { align: 'right' });
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      doc.fillColor('#999').fontSize(8).text(`${i + 1} / ${pages.count}`, 48, doc.page.height - 36, {
        align: 'center',
        width: doc.page.width - 96,
      });
    }
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });
}

export async function generateReportArtifact(
  snapshot: AdminReportSnapshot,
  format: AdminReportFormat,
  filePath: string
): Promise<void> {
  if (format === 'csv') return writeReportCsv(snapshot, filePath);
  if (format === 'xlsx') return writeReportXlsx(snapshot, filePath);
  return writeReportPdf(snapshot, filePath);
}

export function extractTotalsFromXlsxBuffer(buffer: Buffer | Uint8Array): Promise<number | null> {
  const wb = new ExcelJS.Workbook();
  const bytes = Buffer.from(buffer);
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return wb.xlsx.load(arrayBuffer).then(() => {
    const ws = wb.worksheets[0];
    if (!ws) return null;
    let total: number | null = null;
    ws.eachRow((row) => {
      const a = row.getCell(1).text;
      if (/TOTAL COMMISSION|إجمالي العمولات/i.test(a)) {
        const v = row.getCell(2).value;
        total = typeof v === 'number' ? v : Number(v);
      }
    });
    return total;
  });
}