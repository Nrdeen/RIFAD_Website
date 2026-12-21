import { validateAiInput } from '../guardrails';
import { AiGlobalProviderBudget } from '../globalProviderBudget';
import type { AiConfig } from '../types';
import { AiUsageLimiter } from '../usageLimiter';
import type { RateLimitStore } from '../../auth/rateLimitStore';
import type { AppDatabase } from '../../db/client';
import type { MarketplaceRepository } from '../../repositories/types';
import { buildAdminAnalyticsSnapshot } from './adminAnalytics';

export {
  parseAdminAnalyticsPeriod,
  parseAdminPeriodFromHttp,
  resolveAdminPeriod,
} from './adminAnalytics';
export type { AdminPeriodPreset, AdminPeriodRequest } from './adminAnalytics';
import { AdminMockAiProvider } from './adminMockProvider';
import { AdminGeminiAdapter, type AdminGeminiTransport } from './adminGeminiAdapter';
import { buildDeterministicExecutiveBrief } from './adminBrief';
import {
  AdminAiConversationStore,
  AdminAiConversationPersistenceError,
  type AdminAiConversationPersistence,
  type AdminAiConversationDetail,
  type AdminAiConversationSummary,
} from './adminConversationsStore';
import type {
  AdminAiChatResponse,
  AdminAiProvider,
  AdminAnalyticsPeriod,
  AdminAnalyticsSnapshot,
  AdminExecutiveBrief,
  AdminStructuredBlockV1,
} from './types';
import type { AdminPeriodRequest } from './adminPeriodEngine';

export class AdminAiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdminAiConfigurationError';
  }
}

export class AdminAiServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AdminAiServiceError';
  }
}

export class AdminAiCommandService {
  private readonly provider: AdminAiProvider;
  private readonly limiter: AiUsageLimiter;
  private readonly globalBudget: AiGlobalProviderBudget;
  private readonly conversationStore: AdminAiConversationStore;

  constructor(
    private readonly repo: MarketplaceRepository,
    private readonly config: AiConfig,
    opts?: {
      provider?: AdminAiProvider;
      rateLimitStore?: RateLimitStore;
      geminiTransport?: AdminGeminiTransport;
      dataDir?: string;
      db?: AppDatabase;
      conversationPersistence?: AdminAiConversationPersistence;
    }
  ) {
    if (opts?.provider) {
      this.provider = opts.provider;
    } else if (config.providerMode === 'mock' || !config.geminiApiKey) {
      this.provider = new AdminMockAiProvider();
    } else if (opts?.geminiTransport) {
      this.provider = new AdminGeminiAdapter(repo, opts.geminiTransport, config.adminModel);
    } else {
      throw new AdminAiConfigurationError(
        'مسار Gemini الإداري يتطلب transport مُحقَنًا — لا mock صامت عند تفعيل المفتاح (H-001).'
      );
    }
    const adminDaily = Math.min(config.dailyUserQuota, 40);
    this.limiter = new AiUsageLimiter({
      rateLimitPerMinute: Math.min(config.rateLimitPerMinute, 15),
      dailyUserQuota: adminDaily,
      dailyIpQuota: adminDaily,
      store: opts?.rateLimitStore,
      requireSharedStore: config.isProduction && Boolean(opts?.rateLimitStore),
    });
    this.globalBudget = new AiGlobalProviderBudget({
      store: opts?.rateLimitStore,
      dailyLimit: config.globalDailyProviderQuota,
      requireSharedStore: config.isProduction === true && Boolean(opts?.rateLimitStore),
    });
    const dataDir = opts?.dataDir || process.env.MIRBAH_DATA_DIR || 'data';
    const persistence = opts?.conversationPersistence || 'json';
    this.conversationStore = new AdminAiConversationStore(dataDir, {
      db: opts?.db,
      persistence,
    });
  }

  async conversationStoreReady(): Promise<void> {
    await this.conversationStore.ready;
  }

  private adminActorKey(userId: string) {
    return `admin-ai:${userId}`;
  }

  private wrapPersistenceError(err: unknown): never {
    if (err instanceof AdminAiConversationPersistenceError) {
      throw new AdminAiServiceError(503, err.message, err.code);
    }
    throw err;
  }

  async getStatus(adminUserId: string) {
    return {
      enabled: true,
      provider: this.provider.name,
      usage: await this.limiter.peek(this.adminActorKey(adminUserId), true),
      scope: 'admin-ai-command-center',
    };
  }

  async getAnalyticsSnapshot(
    periodInput?: AdminAnalyticsPeriod | Partial<AdminPeriodRequest>
  ): Promise<AdminAnalyticsSnapshot> {
    return buildAdminAnalyticsSnapshot(this.repo, periodInput || 'today');
  }

  async buildBrief(
    periodInput?: AdminAnalyticsPeriod | Partial<AdminPeriodRequest>
  ): Promise<AdminExecutiveBrief> {
    const snapshot = await buildAdminAnalyticsSnapshot(this.repo, periodInput || 'today');
    return buildDeterministicExecutiveBrief(snapshot);
  }

  listConversations(adminUserId: string): AdminAiConversationSummary[] {
    return this.conversationStore.list(this.adminActorKey(adminUserId));
  }

  getConversation(adminUserId: string, conversationId: string): AdminAiConversationDetail | null {
    return this.conversationStore.get(this.adminActorKey(adminUserId), conversationId);
  }

  createConversation(adminUserId: string, title?: unknown): AdminAiConversationDetail {
    try {
      return this.conversationStore.create(this.adminActorKey(adminUserId), title);
    } catch (e) {
      this.wrapPersistenceError(e);
    }
  }

  deleteConversation(adminUserId: string, conversationId: string): boolean {
    return this.conversationStore.delete(this.adminActorKey(adminUserId), conversationId);
  }

  async chat(params: {
    adminUserId: string;
    message: unknown;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    locale?: 'ar' | 'en';
    conversationId?: string | null;
    period?: AdminAnalyticsPeriod | Partial<AdminPeriodRequest>;
  }): Promise<AdminAiChatResponse> {
    const check = validateAiInput(params.message, this.config.maxMessageLength);
    if (!check.ok) {
      throw new AdminAiServiceError(400, check.error || 'طلب غير صالح', check.code || 'invalid_input');
    }
    const quota = await this.limiter.consume(this.adminActorKey(params.adminUserId), true);
    if (!quota.allowed) {
      throw new AdminAiServiceError(
        429,
        'تجاوزت حد استخدام مساعد الإدارة.',
        quota.reason || 'rate_limited',
        quota.retryAfterSeconds
      );
    }
    if (this.provider.name === 'gemini') {
      const g = await this.globalBudget.consume(this.config.isProduction === true && this.config.geminiApiKey.length > 0);
      if (!g.allowed) {
        throw new AdminAiServiceError(
          g.reason === 'global_provider_budget_not_configured' ? 503 : 429,
          'ميزانية المزود العالمية غير متاحة أو مستنفدة.',
          g.reason || 'ai_global_budget_exceeded',
          g.retryAfterSeconds
        );
      }
    }
    const snapshot = await buildAdminAnalyticsSnapshot(this.repo, params.period || 'today');
    let history = params.history || [];
    if (params.conversationId) {
      const conv = this.getConversation(params.adminUserId, params.conversationId);
      if (conv) {
        history = conv.messages.map((m) => ({ role: m.role, content: m.content }));
      }
    }
    const raw = await this.provider.generateReply({
      userMessage: check.sanitizedMessage,
      history,
      snapshot,
      locale: params.locale,
    });
    const structured: AdminStructuredBlockV1 = {
      version: 1,
      text: raw.text,
      metrics: raw.snapshot || snapshot,
      highlights: [
        `pending_listings:${snapshot.overview.listings.pending}`,
        `open_reports:${snapshot.overview.reports.open}`,
        `period:${snapshot.periodPreset}`,
      ],
      followUps: [
        params.locale === 'en' ? 'Moderation queue summary' : 'ملخص طابور المراجعة',
        params.locale === 'en' ? 'Commission pipeline' : 'خط العمولات',
      ],
    };
    let saved: { conversationId: string };
    try {
      saved = this.conversationStore.appendTurn({
        ownerKey: this.adminActorKey(params.adminUserId),
        conversationId: params.conversationId,
        userText: check.sanitizedMessage,
        assistantText: raw.text,
      });
    } catch (e) {
      this.wrapPersistenceError(e);
    }
    return {
      reply: raw.text,
      provider: raw.provider,
      usage: quota.usage,
      structured,
      conversationId: saved.conversationId,
    };
  }
}