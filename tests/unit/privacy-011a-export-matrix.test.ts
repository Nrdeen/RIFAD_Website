import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPrivacyExportBundle } from '../../server/privacy/export';
import { PRIVACY_EXPORT_FIELD_MATRIX } from '../../server/privacy/exportFieldMatrix';

test('extended export uses v2 schema and includes legal matrix', () => {
  const b = buildPrivacyExportBundle({
    user: { id: 'u1', name: 'A' },
    listingsSummary: [{ id: 'l1', title: 'T' }],
    legalFieldMatrix: PRIVACY_EXPORT_FIELD_MATRIX,
  });
  assert.equal(b.schemaVersion, 'rifad-privacy-export.v2');
  assert.ok(Array.isArray(b.legalFieldMatrix));
  assert.ok((b.legalFieldMatrix as unknown[]).length >= 5);
});