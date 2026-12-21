import ExcelJS from 'exceljs';
import type { NewsletterSubscriberRow } from './types';

export async function buildSubscribersXlsxBuffer(rows: NewsletterSubscriberRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('subscribers');
  ws.columns = [
    { header: 'email', key: 'email', width: 32 },
    { header: 'status', key: 'status', width: 14 },
    { header: 'source', key: 'source', width: 16 },
    { header: 'subscribed_at', key: 'subscribedAt', width: 24 },
    { header: 'confirmed_at', key: 'confirmedAt', width: 24 },
    { header: 'policy_version', key: 'policyVersion', width: 20 },
  ];
  for (const r of rows) {
    ws.addRow({
      email: r.email,
      status: r.status,
      source: r.source,
      subscribedAt: r.subscribedAt,
      confirmedAt: r.confirmedAt || '',
      policyVersion: r.policyVersion,
    });
  }
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}