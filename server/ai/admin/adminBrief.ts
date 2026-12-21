import type { AdminAnalyticsSnapshot, AdminExecutiveBrief, AdminExecutiveBriefSectionV2 } from './types';

const BRIEF_SECTION_SPECS: Array<{
  id: string;
  titleAr: string;
  titleEn: string;
  body: (s: AdminAnalyticsSnapshot, ar: boolean) => string;
}> = [
  {
    id: 'executive_headline',
    titleAr: 'عنوان تنفيذي',
    titleEn: 'Executive headline',
    body: (s, ar) =>
      ar
        ? `لقطة ${s.periodLabelRiyadh.start} — ${s.periodLabelRiyadh.end}: ${s.overview.users.total} مستخدم، ${s.overview.listings.published} إعلان منشور، ${s.overview.reports.open} بلاغ مفتوح.`
        : `Window ${s.periodLabelRiyadh.start} — ${s.periodLabelRiyadh.end}: ${s.overview.users.total} users, ${s.overview.listings.published} published listings, ${s.overview.reports.open} open reports.`,
  },
  {
    id: 'users_overview',
    titleAr: 'المستخدمون',
    titleEn: 'Users',
    body: (s, ar) => {
      const u = s.overview.users;
      return ar
        ? `الإجمالي ${u.total} (نشط ${u.active}، موقوف ${u.suspended}، مشترون ${u.buyers}، بائعون ${u.sellers}، إداريون ${u.admins}).`
        : `Total ${u.total} (active ${u.active}, suspended ${u.suspended}, buyers ${u.buyers}, sellers ${u.sellers}, admins ${u.admins}).`;
    },
  },
  {
    id: 'seller_verification',
    titleAr: 'توثيق المربين',
    titleEn: 'Seller verification',
    body: (s, ar) => {
      const v = s.overview.sellers;
      return ar
        ? `${v.verified} موثق من ${v.total} (قيد المراجعة ${v.pending}، مرفوض ${v.rejected}).`
        : `${v.verified} verified of ${v.total} (pending ${v.pending}, rejected ${v.rejected}).`;
    },
  },
  {
    id: 'listings_pipeline',
    titleAr: 'خط الإعلانات',
    titleEn: 'Listings pipeline',
    body: (s, ar) => {
      const l = s.overview.listings;
      return ar
        ? `منشور ${l.published}، قيد المراجعة ${l.pending}، مرفوض ${l.rejected}، مباع ${l.sold}، مسودة ${l.draft}، منتهي ${l.expired}.`
        : `Published ${l.published}, pending ${l.pending}, rejected ${l.rejected}, sold ${l.sold}, draft ${l.draft}, expired ${l.expired}.`;
    },
  },
  {
    id: 'moderation_queue',
    titleAr: 'طابور المراجعة',
    titleEn: 'Moderation queue',
    body: (s, ar) => {
      const l = s.overview.listings;
      return ar
        ? `${l.pending} إعلان بانتظار المراجعة؛ ${l.rejected} مرفوض سابقاً.`
        : `${l.pending} listings awaiting review; ${l.rejected} previously rejected.`;
    },
  },
  {
    id: 'reports_status',
    titleAr: 'البلاغات',
    titleEn: 'Reports',
    body: (s, ar) => {
      const r = s.overview.reports;
      return ar
        ? `مفتوحة ${r.open} (إعلانات ${r.listingReportsOpen}، تعليقات ${r.commentReportsOpen})؛ محلولة ${r.resolved}؛ مرفوضة ${r.dismissed}.`
        : `Open ${r.open} (listings ${r.listingReportsOpen}, comments ${r.commentReportsOpen}); resolved ${r.resolved}; dismissed ${r.dismissed}.`;
    },
  },
  {
    id: 'community_comments',
    titleAr: 'التعليقات',
    titleEn: 'Comments',
    body: (s, ar) =>
      ar
        ? `إجمالي التعليقات على المنصة: ${s.overview.comments.total}.`
        : `Total platform comments: ${s.overview.comments.total}.`,
  },
  {
    id: 'commissions_pipeline',
    titleAr: 'خط العمولات',
    titleEn: 'Commission pipeline',
    body: (s, ar) => {
      const c = s.commissions;
      return ar
        ? `عينة ${c.sampledTotal}: بانتظار المراجعة ${c.pendingReview}، معتمدة ${c.approved}، مرفوضة ${c.rejected} (${c.status}).`
        : `Sample ${c.sampledTotal}: pending review ${c.pendingReview}, approved ${c.approved}, rejected ${c.rejected} (${c.status}).`;
    },
  },
  {
    id: 'audit_recent',
    titleAr: 'نشاط التدقيق',
    titleEn: 'Audit activity',
    body: (s, ar) => {
      const n = s.overview.recentActivity.length;
      const latest = s.overview.recentActivity[0];
      const tail = latest
        ? ar
          ? ` آخر حدث: ${latest.action} على ${latest.targetType}.`
          : ` Latest: ${latest.action} on ${latest.targetType}.`
        : ar
          ? ' لا أحداث حديثة في اللقطة.'
          : ' No recent events in snapshot.';
      return ar ? `${n} أحداث حديثة في اللقطة.${tail}` : `${n} recent audit entries in snapshot.${tail}`;
    },
  },
  {
    id: 'ai_command_center',
    titleAr: 'مساعد الإدارة',
    titleEn: 'Admin AI',
    body: (s, ar) =>
      ar
        ? `مساعد قراءة فقط؛ مؤشرات التكلفة الحية غير متاحة (${s.unavailableMetrics.filter((m) => m.includes('provider')).join(', ') || '—'}).`
        : `Read-only assistant; live cost metrics unavailable (${s.unavailableMetrics.filter((m) => m.includes('provider')).join(', ') || '—'}).`,
  },
  {
    id: 'decision_intelligence',
    titleAr: 'دعم القرارات',
    titleEn: 'Decision intelligence',
    body: (s, ar) => {
      const l = s.overview.listings;
      return ar
        ? `006G — مقاييس من لقطة التحليلات: منشور ${l.published}، قيد المراجعة ${l.pending}؛ السيناريوهات معزولة عن إجماليات العمولات الفعلية.`
        : `006G — analytics snapshot metrics: published ${l.published}, pending ${l.pending}; scenarios isolated from actual commission totals.`;
    },
  },
  {
    id: 'monitoring_risk_center',
    titleAr: 'مركز المراقبة والتنبيهات',
    titleEn: 'Monitoring & risk center',
    body: (s, ar) => {
      const risks: string[] = [];
      if (s.overview.reports.open > 5) risks.push(ar ? 'بلاغات مفتوحة مرتفعة' : 'elevated open reports');
      if (s.overview.listings.pending > 10) risks.push(ar ? 'طابور مراجعة مرتفع' : 'elevated pending listings');
      if (s.overview.listings.published === 0) risks.push(ar ? 'لا إعلانات منشورة' : 'zero published listings');
      const text = risks.length
        ? risks.join(ar ? '؛ ' : '; ')
        : ar
          ? 'لا قواعد مراقبة حتمية مُطلقة في اللقطة (مقاييس غير المتوفرة لا تُعامل كصفر).'
          : 'No deterministic monitoring rules fired on this snapshot (missing metrics are not treated as zero).';
      return ar
        ? `006F — محرك مراقبة إداري (إشارات فقط، بلا إجراء تلقائي): ${text}`
        : `006F — admin monitoring engine (signals only, no auto actions): ${text}`;
    },
  },
  {
    id: 'risk_signals',
    titleAr: 'إشارات مخاطر',
    titleEn: 'Risk signals',
    body: (s, ar) => {
      const risks: string[] = [];
      if (s.overview.reports.open > 0) risks.push(ar ? 'بلاغات مفتوحة' : 'open reports');
      if (s.overview.listings.pending > 0) risks.push(ar ? 'إعلانات قيد المراجعة' : 'pending listings');
      if (s.overview.users.suspended > 0) risks.push(ar ? 'حسابات موقوفة' : 'suspended accounts');
      const text = risks.length ? risks.join(ar ? '، ' : ', ') : ar ? 'لا إشارات حرجة في اللقطة' : 'no critical signals in snapshot';
      return ar ? `مراقبة: ${text}.` : `Watch: ${text}.`;
    },
  },
  {
    id: 'recommended_actions',
    titleAr: 'إجراءات مقترحة',
    titleEn: 'Recommended actions',
    body: (s, ar) => {
      const steps: string[] = [];
      if (s.overview.listings.pending > 0)
        steps.push(ar ? 'مراجعة طابور الإعلانات' : 'Review listing moderation queue');
      if (s.overview.reports.open > 0) steps.push(ar ? 'معالجة البلاغات المفتوحة' : 'Triage open reports');
      if (s.commissions.pendingReview > 0)
        steps.push(ar ? 'مراجعة عمولات بانتظار الاعتماد' : 'Review pending commissions');
      if (!steps.length) steps.push(ar ? 'متابعة المراقبة الروتينية' : 'Continue routine monitoring');
      return steps.join(ar ? '؛ ' : '; ');
    },
  },
  {
    id: 'coverage_gaps',
    titleAr: 'فجوات التغطية',
    titleEn: 'Coverage gaps',
    body: (s, ar) => {
      const partial = s.metrics.filter((m) => m.status === 'partial' || m.status === 'missing');
      const ids = partial.map((m) => m.id).slice(0, 6);
      return ar
        ? `مؤشرات جزئية/غير متاحة: ${ids.join(', ') || 'لا شيء'}. تصدير BI مؤجل لـ 006D.`
        : `Partial/missing metrics: ${ids.join(', ') || 'none'}. BI export deferred to 006D.`;
    },
  },
];

export function buildBriefSectionsV2(snapshot: AdminAnalyticsSnapshot): AdminExecutiveBriefSectionV2[] {
  return BRIEF_SECTION_SPECS.map((spec) => ({
    id: spec.id,
    titleAr: spec.titleAr,
    titleEn: spec.titleEn,
    bodyAr: spec.body(snapshot, true),
    bodyEn: spec.body(snapshot, false),
  }));
}

export function buildDeterministicExecutiveBrief(snapshot: AdminAnalyticsSnapshot): AdminExecutiveBrief {
  const sectionsV2 = buildBriefSectionsV2(snapshot);
  const cmp = snapshot.periodBounds.compare;
  const comparison = cmp
    ? {
        periodLabelRiyadh: cmp.labelRiyadh,
        summaryAr: `مقارنة بالفترة السابقة: أحداث تدقيق ${snapshot.historical.auditEventsInPeriod} مقابل ${snapshot.historical.auditEventsInComparePeriod ?? 0}.`,
        summaryEn: `Vs previous period: audit events ${snapshot.historical.auditEventsInPeriod} vs ${snapshot.historical.auditEventsInComparePeriod ?? 0}.`,
      }
    : undefined;
  return {
    version: 3,
    schemaVersion: '2.1',
    generatedAtIso: snapshot.asOfIso,
    riyadhDate: snapshot.asOfRiyadh,
    period: snapshot.period,
    periodPreset: snapshot.periodPreset,
    titleAr: `ملخص تنفيذي — رِفاد (${snapshot.periodPreset})`,
    titleEn: `Executive brief — RIFAD (${snapshot.periodPreset})`,
    sectionsV2,
    sectionsAr: sectionsV2.map((s) => s.bodyAr),
    sectionsEn: sectionsV2.map((s) => s.bodyEn),
    comparison,
    reconciliation: {
      schemaVersion: '2.1',
      compareIncluded: Boolean(cmp),
      auditEventsPrimary: snapshot.historical.auditEventsInPeriod,
      auditEventsCompare: snapshot.historical.auditEventsInComparePeriod,
    },
    snapshot,
    enrichedByProvider: false,
  };
}