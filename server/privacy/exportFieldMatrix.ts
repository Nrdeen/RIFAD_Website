/** Legal-review metadata — fields intentionally withheld or minimized in portable export. */
export interface PrivacyExportFieldDecision {
  section: string;
  field: string;
  includedInExport: boolean | 'summary_only' | 'user_messages_only';
  legalReview: boolean;
  rationaleEn: string;
  rationaleAr: string;
}

export const PRIVACY_EXPORT_FIELD_MATRIX: PrivacyExportFieldDecision[] = [
  {
    section: 'credentials',
    field: 'passwordHash, sessions, oauth tokens',
    includedInExport: false,
    legalReview: false,
    rationaleEn: 'Security secrets excluded by design.',
    rationaleAr: 'أسرار الأمان مستبعدة حسب التصميم.',
  },
  {
    section: 'marketplaceMessages',
    field: 'messages[].body (other participant)',
    includedInExport: 'user_messages_only',
    legalReview: true,
    rationaleEn: 'Third-party content minimized; only subject-authored bodies exported in full.',
    rationaleAr: 'تقليل بيانات الطرف الثالث؛ تصدير نص الرسائل الكامل للمستخدم فقط.',
  },
  {
    section: 'marketplaceMessages',
    field: 'otherParticipantName',
    includedInExport: 'summary_only',
    legalReview: true,
    rationaleEn: 'Display name of counterparty may require legal basis review for portability.',
    rationaleAr: 'اسم الطرف الآخر قد يتطلب مراجعة قانونية لأساس النقل.',
  },
  {
    section: 'aiAssistant',
    field: 'messages with attachment signed URLs',
    includedInExport: 'summary_only',
    legalReview: true,
    rationaleEn: 'Attachment URLs excluded; metadata and user text retained where owned.',
    rationaleAr: 'روابط المرفقات مستبعدة؛ الاحتفاظ بالبيانات الوصفية ونص المستخدم.',
  },
  {
    section: 'commission',
    field: 'financial records',
    includedInExport: true,
    legalReview: true,
    rationaleEn: 'Seller-owned commission rows exported; retention for tax disputes per owner policy.',
    rationaleAr: 'سجلات العمولة للبائع تُصدَّر؛ الاحتفاظ للنزاعات الضريبية حسب سياسة المالك.',
  },
  {
    section: 'support',
    field: 'contact_inquiries',
    includedInExport: false,
    legalReview: true,
    rationaleEn: 'Inquiries tied to email/phone not keyed to user id — manual DSAR match only.',
    rationaleAr: 'طلبات الدعم غير مربوطة بمعرف المستخدم — مطابقة يدوية فقط.',
  },
  {
    section: 'admin',
    field: 'auditLogs, reports',
    includedInExport: false,
    legalReview: false,
    rationaleEn: 'Platform security logs are not personal data export of the subject.',
    rationaleAr: 'سجلات أمن المنصة ليست تصديراً لبيانات الشخص المعني.',
  },
];