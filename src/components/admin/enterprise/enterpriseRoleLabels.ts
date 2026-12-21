/** Display labels for enterprise staff roles (AR/EN). */
export const ENTERPRISE_ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  super_admin: { ar: 'مشرف أعلى (مالك)', en: 'Super admin (owner)' },
  general_admin: { ar: 'مشرف عام', en: 'General admin' },
  listing_moderator: { ar: 'مراقب إعلانات', en: 'Listing moderator' },
  user_management: { ar: 'إدارة مستخدمين', en: 'User management' },
  breeder_verification: { ar: 'توثيق مربين', en: 'Breeder verification' },
  finance: { ar: 'مالية', en: 'Finance' },
  support: { ar: 'دعم', en: 'Support' },
  security_audit: { ar: 'تدقيق أمني', en: 'Security audit' },
  content_catalog: { ar: 'كتالوج محتوى', en: 'Content catalog' },
  read_only_analyst: { ar: 'محلل قراءة فقط', en: 'Read-only analyst' },
};

export function roleLabel(id: string, isEn: boolean): string {
  const row = ENTERPRISE_ROLE_LABELS[id];
  if (!row) return id;
  return isEn ? row.en : row.ar;
}