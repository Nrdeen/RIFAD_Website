import type { AdminAiProvider, AdminAiProviderInput, AdminAiProviderOutput } from './types';

export class AdminMockAiProvider implements AdminAiProvider {
  readonly name = 'mock' as const;

  async generateReply(input: AdminAiProviderInput): Promise<AdminAiProviderOutput> {
    const msg = input.userMessage.toLowerCase();
    const o = input.snapshot.overview;
  const ar = input.locale !== 'en';
    if (/moderation|مراجعة|pending|بلاغ/.test(msg)) {
      return {
        provider: 'mock',
        text: ar
          ? `طابور المراجعة: ${o.listings.pending} إعلان قيد المراجعة، ${o.reports.open} بلاغ مفتوح.`
          : `Moderation queue: ${o.listings.pending} pending listings, ${o.reports.open} open reports.`,
        snapshot: input.snapshot,
      };
    }
    if (/commission|عمول/.test(msg)) {
      return {
        provider: 'mock',
        text: ar
          ? 'ملخص العمولات متاح عبر أداة getCommissionPipelineSummary (قراءة فقط).'
          : 'Commission pipeline summary available via getCommissionPipelineSummary (read-only).',
        snapshot: input.snapshot,
      };
    }
    return {
      provider: 'mock',
      text: ar
        ? `مركز الذكاء الإداري: ${o.users.total} مستخدم، ${o.listings.published} إعلان منشور، ${o.reports.open} بلاغ مفتوح (توقيت ${input.snapshot.asOfRiyadh}).`
        : `Admin command center: ${o.users.total} users, ${o.listings.published} published listings, ${o.reports.open} open reports (${input.snapshot.asOfRiyadh}).`,
      snapshot: input.snapshot,
    };
  }
}