#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createFakeAiRepo } from '../tests/helpers/aiTestRepo.ts';
import { buildAdminReportSnapshot } from '../server/admin/reports/reportSnapshotBuilder.ts';
import { generateReportArtifact, extractTotalsFromXlsxBuffer } from '../server/admin/reports/reportGenerators.ts';

const types = [
  'executive',
  'financial',
  'user',
  'breeder',
  'marketplace',
  'moderation',
  'security_ops',
  'support',
];

async function main() {
  const outArg = process.argv[2];
  if (!outArg) {
    console.error('Usage: node scripts/run-phase06db-xlsx-samples.mjs <outDir>');
    process.exit(1);
  }
  const outDir = path.resolve(outArg);
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = { generatedAt: new Date().toISOString(), samples: [] };
  const { repo } = createFakeAiRepo();
  for (const reportType of types) {
    for (const locale of ['ar', 'en']) {
      const snapshot = await buildAdminReportSnapshot({
        repo,
        reportType,
        period: { preset: '7d', compareMode: 'none' },
        locale,
      });
      const name = `${reportType}-${locale}.xlsx`;
      const filePath = path.join(outDir, name);
      await generateReportArtifact(snapshot, 'xlsx', filePath);
      const buf = fs.readFileSync(filePath);
      const sha = await import('node:crypto').then((c) =>
        c.createHash('sha256').update(buf).digest('hex').toUpperCase()
      );
      let parsedTotal = null;
      if (reportType === 'financial') {
        parsedTotal = await extractTotalsFromXlsxBuffer(buf);
      }
      manifest.samples.push({
        reportType,
        locale,
        file: name,
        bytes: buf.length,
        sha256: sha,
        financialTotalCommissionSar: parsedTotal,
        checksum: snapshot.reconciliation.checksum,
      });
    }
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Wrote ${manifest.samples.length} XLSX samples to ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});