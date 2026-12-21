import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { MarketplaceRepository } from '../repositories/types';
import { DEFAULT_AI_MODEL, DEFAULT_STT_MODEL, DEFAULT_TTS_MODEL } from './config';
import { buildGeminiToolBundle } from './geminiToolDeclarations';
import {
  AiToolExecutionError,
  executeCompareListingsOrBreedsTool,
  executeGetAccountSummaryTool,
  executeGetBreedPriceGuidesTool,
  executeGetMarketStatsTool,
  executeRetrievePlatformKnowledgeTool,
  executeSearchPublishedListingsTool,
  executeSearchVerifiedBreedersTool,
} from './marketplaceTools';
import type {
  AiBreederCard,
  AiConfig,
  AiListingCard,
  AiMarketStats,
  AiProvider,
  AiProviderInput,
  AiProviderOutput,
  AiStreamCallbacks,
} from './types';

const SECONDARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export class AiProviderUpstreamError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'AiProviderUpstreamError';
  }
}

function isRetryableUpstreamError(err: unknown): boolean {
  const status = Number((err as any)?.status || (err as any)?.statusCode || 0);
  const msg = String((err as any)?.message || '');
  if (/AbortError|aborted|timeout|cancelled/i.test(msg)) return false;
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429) {
    return false;
  }
  return (
    status >= 500 ||
    /ECONNRESET|ETIMEDOUT|ENOTFOUND|fetch failed|unavailable|high demand|overloaded/i.test(msg)
  );
}

function isModelFallbackError(err: unknown): boolean {
  const status = Number((err as any)?.status || (err as any)?.statusCode || 0);
  const msg = String((err as any)?.message || '');
  if (/AbortError|aborted|cancelled/i.test(msg)) return false;
  if (status === 429 || /RESOURCE_EXHAUSTED|rate limit|quota/i.test(msg)) {
    return true;
  }
  return isRetryableUpstreamError(err);
}

function buildToolSynthesisFallback(
  input: AiProviderInput,
  state: {
    collectedCards: AiListingCard[];
    collectedBreederCards: AiBreederCard[];
    collectedStats: AiMarketStats | null;
    toolSearchExecuted: boolean;
  }
): string | null {
  const en = input.locale === 'en';
  if (state.collectedCards.length > 0) {
    return en
      ? `Here are ${state.collectedCards.length} RIFAD listing(s) that may match your request.`
      : `إليك ${state.collectedCards.length} إعلاناً على مربح قد يناسب طلبك.`;
  }
  if (state.collectedBreederCards.length > 0) {
    return en
      ? `Here are ${state.collectedBreederCards.length} verified breeder profile(s) from RIFAD.`
      : `إليك ${state.collectedBreederCards.length} ملف مربي موثق على مربح.`;
  }
  if (state.collectedStats) {
    return en ? 'Here is the latest RIFAD market summary for your question.' : 'إليك ملخص السوق من رِفاد لطلبك.';
  }
  if (state.toolSearchExecuted) {
    return en
      ? 'I searched RIFAD but did not find an exact match yet — try a more specific breed or region.'
      : 'بحثت في رِفاد ولم أجد تطابقاً دقيقاً بعد — جرّب سلالة أو منطقة أوضح.';
  }
  return null;
}

function extractGeminiResponseText(response: {
  text?: string;
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}): string {
  const direct = (response.text || '').trim();
  if (direct) return direct;
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();
}

function mapGeminiError(err: unknown): AiProviderUpstreamError {
  if (err instanceof AiProviderUpstreamError) return err;
  if (err instanceof AiToolExecutionError) {
    return new AiProviderUpstreamError(503, err.message, 'ai_tool_failure');
  }

  const status = Number((err as any)?.status || (err as any)?.statusCode || 502);
  const msg = String((err as any)?.message || '');

  if (/aborted|AbortError|cancelled/i.test(msg) || (err as any)?.name === 'AbortError') {
    return new AiProviderUpstreamError(499, 'تم إيقاف التوليد.', 'ai_aborted');
  }

  console.warn('[ai:gemini] Upstream request failed', {
    status,
    name: (err as any)?.name || 'Error',
    message: msg.slice(0, 220),
  });

  if (status === 404 || /NOT_FOUND/i.test(msg)) {
    return new AiProviderUpstreamError(
      502,
      'معرف نموذج المساعد الذكي المحدد غير متاح حالياً، يرجى مراجعة إعدادات النموذج.',
      'ai_model_not_found'
    );
  }
  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
    return new AiProviderUpstreamError(
      503,
      'المساعد الذكي غير متاح مؤقتاً في هذه اللحظة. تقدر تبحث مباشرة في قائمة الإعلانات أو تحاول بعد لحظات.',
      'ai_auth_error'
    );
  }
  if (status === 400 || /INVALID_ARGUMENT/i.test(msg)) {
    return new AiProviderUpstreamError(
      400,
      'تعذر معالجة الملف أو الطلب المرفق. تأكد أن الصورة أو ملف PDF سليم وغير تالف ثم حاول مرة أخرى.',
      'ai_invalid_request'
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
    return new AiProviderUpstreamError(
      429,
      'الخدمة مزدحمة الآن بشكل مؤقت، جرب مرة ثانية بعد ثوانٍ قليلة.',
      'ai_upstream_rate_limited'
    );
  }
  if (status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(msg)) {
    return new AiProviderUpstreamError(
      503,
      'الخدمة تشهد ضغطاً مؤقتاً حالياً، يمكنك إعادة المحاولة بعد لحظات.',
      'ai_upstream_busy'
    );
  }
  if (/timeout/i.test(msg)) {
    return new AiProviderUpstreamError(
      504,
      'تأخر الرد قليلاً عن المعتاد. تقدر تعيد المحاولة الآن أو تستخدم البحث المباشر في السوق.',
      'ai_timeout'
    );
  }
  return new AiProviderUpstreamError(
    502,
    'المساعد الذكي غير متاح مؤقتاً في هذه اللحظة. تقدر تبحث مباشرة في قائمة الإعلانات أو تحاول بعد لحظات.',
    'ai_upstream_error'
  );
}

function buildUserParts(input: AiProviderInput): any[] {
  const parts: any[] = [];
  if (input.attachments && input.attachments.length > 0) {
    for (const att of input.attachments) {
      parts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.base64Data,
        },
      });
    }
  }
  parts.push({
    text:
      input.userMessage ||
      (input.locale === 'en'
        ? 'Analyze the attached file(s).'
        : 'حلّل المرفقات التالية بدقة.'),
  });
  return parts;
}

export class GeminiAiProvider implements AiProvider {
  readonly name = 'gemini' as const;
  private readonly client: GoogleGenAI;
  private readonly hasClientOverride: boolean;

  constructor(
    private readonly config: AiConfig,
    private readonly repo?: MarketplaceRepository,
    clientOverride?: GoogleGenAI
  ) {
    if (!clientOverride && !config.geminiApiKey) {
      throw new Error('GeminiAiProvider requires a configured GEMINI_API_KEY.');
    }
    this.hasClientOverride = Boolean(clientOverride);
    this.client =
      clientOverride ||
      new GoogleGenAI({
        apiKey: config.geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
  }

  private buildModelConfig(
    modelName: string,
    systemInstruction: string,
    tools: any[] | undefined,
    signal?: AbortSignal
  ) {
    const supportsGemini4Thinking = modelName.startsWith('gemini-4');
    return {
      systemInstruction,
      ...(supportsGemini4Thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
      ...(tools ? { tools } : {}),
      ...(signal ? { abortSignal: signal } : {}),
    };
  }

  private getModelCandidates(preferredModel?: string): string[] {
    if (process.env.MIRBAH_B1_DISABLE_MODEL_FALLBACK === 'true') {
      return [preferredModel || this.config.model];
    }
    if (preferredModel && preferredModel !== DEFAULT_AI_MODEL) {
      return [preferredModel];
    }
    if (!this.hasClientOverride && this.config.model === DEFAULT_AI_MODEL) {
      return [this.config.model, SECONDARY_GEMINI_MODEL];
    }
    return [preferredModel || this.config.model];
  }

  private async runWithDeadline<T>(
    promise: Promise<T>,
    deadlineMs: number,
    signal?: AbortSignal
  ): Promise<T> {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) {
      throw new Error('Gemini request timeout');
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abortHandler: (() => void) | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Gemini request timeout')), remainingMs);
          timer.unref?.();
          if (signal) {
            abortHandler = () => reject(new DOMException('Aborted', 'AbortError'));
            signal.addEventListener('abort', abortHandler, { once: true });
          }
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
      if (signal && abortHandler) signal.removeEventListener('abort', abortHandler);
    }
  }

  private async callModelWithRetry(
    contents: any[],
    systemInstruction: string,
    tools: any[] | undefined,
    deadlineMs: number,
    signal?: AbortSignal,
    preferredModel?: string
  ) {
    const candidates = this.getModelCandidates(preferredModel);
    let lastErr: unknown;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const modelName = candidates[idx];
      const executeOnce = () =>
        this.runWithDeadline(
          this.client.models.generateContent({
            model: modelName,
            contents,
            config: this.buildModelConfig(modelName, systemInstruction, tools, signal),
          }),
          deadlineMs,
          signal
        );

      try {
        return { modelUsed: modelName, response: await executeOnce() };
      } catch (firstErr) {
        lastErr = firstErr;
        const remainingMs = deadlineMs - Date.now();
        if (signal?.aborted) {
          throw firstErr;
        }
        if (process.env.MIRBAH_B1_NO_RETRY === 'true') {
          throw firstErr;
        }
        if (
          !isRetryableUpstreamError(firstErr) ||
          remainingMs < Math.min(2000, this.config.timeoutMs * 0.35)
        ) {
          if (
            idx + 1 < candidates.length &&
            isModelFallbackError(firstErr) &&
            remainingMs >= 2500
          ) {
            continue;
          }
          throw firstErr;
        }
        await new Promise((r) => setTimeout(r, 300));
        try {
          return { modelUsed: modelName, response: await executeOnce() };
        } catch (secondErr) {
          lastErr = secondErr;
          const canTrySecondary =
            idx + 1 < candidates.length &&
            !signal?.aborted &&
            isModelFallbackError(secondErr) &&
            deadlineMs - Date.now() >= 2500;
          if (!canTrySecondary) {
            throw secondErr;
          }
        }
      }
    }

    throw lastErr;
  }

  private resolveToolsForTurn(input: AiProviderInput): any[] | undefined {
    const hasAttachments = Boolean(input.attachments && input.attachments.length > 0);
    const allowToolsForTurn =
      Boolean(this.repo) &&
      (hasAttachments ||
        (input.context?.intent !== 'greeting' &&
          input.context?.intent !== 'casual_chat' &&
          input.context?.clarificationStage !== 'ask_region' &&
          input.context?.clarificationStage !== 'ask_budget'));

    return allowToolsForTurn
      ? buildGeminiToolBundle(Boolean(input.isAuthenticated))
      : undefined;
  }

  private async executeFunctionCalls(
    functionCalls: any[],
    input: AiProviderInput,
    state: {
      collectedCards: AiListingCard[];
      collectedBreederCards: AiBreederCard[];
      collectedStats: AiMarketStats | null;
      toolSearchExecuted: boolean;
      toolSearchFailed: boolean;
    }
  ): Promise<any[]> {
    const responseParts: any[] = [];
    for (const call of functionCalls) {
      const callArgs = (call.args && typeof call.args === 'object' ? call.args : {}) as Record<
        string,
        unknown
      >;

      if (call.name === 'searchPublishedListings' && this.repo) {
        state.toolSearchExecuted = true;
        try {
          const searchRes = await executeSearchPublishedListingsTool(this.repo, callArgs);
          state.collectedCards.splice(0, state.collectedCards.length, ...searchRes.cards);
          state.toolSearchFailed = false;
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                totalMatchingListings: searchRes.totalMatchingListings,
                listings: searchRes.listingsSummary,
              },
            },
          });
        } catch (toolErr) {
          state.toolSearchFailed = true;
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error:
                  toolErr instanceof Error ? toolErr.message : 'Listing search tool unavailable',
              },
            },
          });
        }
      } else if (call.name === 'getBreedPriceGuides' && this.repo) {
        try {
          const guidesRes = await executeGetBreedPriceGuidesTool(this.repo, callArgs);
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: guidesRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Breed guides lookup failed',
              },
            },
          });
        }
      } else if (call.name === 'getMarketStats' && this.repo) {
        try {
          const statsRes = await executeGetMarketStatsTool(this.repo, callArgs);
          if (statsRes.stats.count > 0) {
            state.collectedStats = statsRes.stats;
          }
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: statsRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Market stats failed',
              },
            },
          });
        }
      } else if (call.name === 'compareListingsOrBreeds' && this.repo) {
        state.toolSearchExecuted = true;
        try {
          const cmpRes = await executeCompareListingsOrBreedsTool(this.repo, callArgs);
          if (cmpRes.cards.length > 0) {
            state.collectedCards.splice(0, state.collectedCards.length, ...cmpRes.cards);
          }
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: cmpRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Comparison failed',
              },
            },
          });
        }
      } else if (call.name === 'searchVerifiedBreeders' && this.repo) {
        try {
          const breedersRes = await executeSearchVerifiedBreedersTool(this.repo, callArgs);
          if (breedersRes.breeders.length > 0) {
            state.collectedBreederCards.splice(
              0,
              state.collectedBreederCards.length,
              ...breedersRes.breeders
            );
          }
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: breedersRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Breeder search failed',
              },
            },
          });
        }
      } else if (call.name === 'retrievePlatformKnowledge') {
        try {
          const knowledgeRes = await executeRetrievePlatformKnowledgeTool(
            callArgs,
            Boolean(input.isAuthenticated)
          );
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: knowledgeRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Knowledge retrieval failed',
              },
            },
          });
        }
      } else if (call.name === 'getAccountSummary' && this.repo && input.viewerUserId) {
        try {
          const accountRes = await executeGetAccountSummaryTool(this.repo, input.viewerUserId);
          responseParts.push({
            functionResponse: { id: call.id, name: call.name, response: accountRes },
          });
        } catch (toolErr) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: toolErr instanceof Error ? toolErr.message : 'Account summary failed',
              },
            },
          });
        }
      } else if (call.name === 'getAccountSummary') {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { error: 'Authentication required for account summary' },
          },
        });
      } else {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { error: 'Unsupported tool' },
          },
        });
      }
    }

    if (state.toolSearchFailed && state.collectedCards.length === 0) {
      throw new AiProviderUpstreamError(
        503,
        'تعذر البحث في الإعلانات حالياً بسبب خلل مؤقت في جلب البيانات، حاول مرة أخرى بعد قليل.',
        'ai_tool_failure'
      );
    }

    return responseParts;
  }

  async generateReply(input: AiProviderInput): Promise<AiProviderOutput> {
    const contents: any[] = [
      ...input.history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: buildUserParts(input) },
    ];

    const tools = this.resolveToolsForTurn(input);
    const deadlineMs = Date.now() + this.config.timeoutMs;
    const state = {
      collectedCards: [] as AiListingCard[],
      collectedBreederCards: [] as AiBreederCard[],
      collectedStats: input.context.marketStats ?? null,
      toolSearchExecuted: false,
      toolSearchFailed: false,
    };

    try {
      let { modelUsed, response } = await this.callModelWithRetry(
        contents,
        input.systemInstruction,
        tools,
        deadlineMs,
        input.signal
      );

      for (let round = 0; round < 2; round += 1) {
        const functionCalls = response.functionCalls;
        const previousContent = response.candidates?.[0]?.content;
        if (!functionCalls || functionCalls.length === 0 || !previousContent || !this.repo) {
          break;
        }
        const responseParts = await this.executeFunctionCalls(functionCalls, input, state);
        contents.push(previousContent);
        contents.push({ role: 'user', parts: responseParts });
        const nextTurn = await this.callModelWithRetry(
          contents,
          input.systemInstruction,
          tools,
          deadlineMs,
          input.signal,
          modelUsed
        );
        response = nextTurn.response;
      }

      let text = extractGeminiResponseText(response);
      if (!text) {
        const synthesized = buildToolSynthesisFallback(input, state);
        if (synthesized) text = synthesized;
      }
      if (!text) {
        text =
          input.locale === 'en'
            ? 'The assistant could not produce a clear reply. Please rephrase your question or browse RIFAD listings.'
            : 'لم يتمكن المساعد من توليد رد واضح، يرجى إعادة صياغة سؤالك.';
      }

      return {
        text,
        provider: 'gemini',
        toolSearchExecuted: state.toolSearchExecuted,
        ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
        ...(state.collectedBreederCards.length ? { breederCards: state.collectedBreederCards } : {}),
        ...(state.collectedStats ? { stats: state.collectedStats } : {}),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  private async runStreamRoundWithRetry(params: {
    contents: any[];
    systemInstruction: string;
    tools: any[] | undefined;
    deadlineMs: number;
    signal?: AbortSignal;
    preferredModel?: string;
    allowModelFallback: boolean;
    onDelta: (delta: string) => void;
  }): Promise<{
    modelUsed: string;
    accumulatedDelta: string;
    roundFunctionCalls: any[];
    lastModelContentParts: any[];
  }> {
    const candidates = params.allowModelFallback
      ? this.getModelCandidates(params.preferredModel)
      : [params.preferredModel || this.config.model];
    let lastErr: unknown;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const modelName = candidates[idx];
      const maxAttempts = 2;

      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        let emittedDelta = '';
        const roundFunctionCalls: any[] = [];
        const lastModelContentParts: any[] = [];

        try {
          const stream = await this.runWithDeadline(
            this.client.models.generateContentStream({
              model: modelName,
              contents: params.contents,
              config: this.buildModelConfig(
                modelName,
                params.systemInstruction,
                params.tools,
                params.signal
              ),
            }),
            params.deadlineMs,
            params.signal
          );

          for await (const chunk of stream) {
            if (params.signal?.aborted) break;
            if (chunk.functionCalls && chunk.functionCalls.length > 0) {
              roundFunctionCalls.push(...chunk.functionCalls);
            }
            const parts = chunk.candidates?.[0]?.content?.parts;
            if (Array.isArray(parts)) {
              lastModelContentParts.push(...parts);
            }
            const delta = chunk.text || '';
            if (delta) {
              emittedDelta += delta;
              params.onDelta(delta);
            }
          }

          return {
            modelUsed: modelName,
            accumulatedDelta: emittedDelta,
            roundFunctionCalls,
            lastModelContentParts,
          };
        } catch (err) {
          lastErr = err;
          // Never retry or switch models after streaming partial output or function calls to client
          if (
            params.signal?.aborted ||
            emittedDelta.length > 0 ||
            roundFunctionCalls.length > 0
          ) {
            throw err;
          }

          const remainingMs = params.deadlineMs - Date.now();
          if (isRetryableUpstreamError(err) && attempt + 1 < maxAttempts && remainingMs >= 2500) {
            await new Promise((r) => setTimeout(r, 300));
            continue;
          }

          const canTryNextModel =
            idx + 1 < candidates.length &&
            isModelFallbackError(err) &&
            remainingMs >= 2500;
          if (canTryNextModel) {
            break;
          }
          throw err;
        }
      }
    }

    throw lastErr;
  }

  async generateReplyStream(
    input: AiProviderInput,
    callbacks: AiStreamCallbacks
  ): Promise<AiProviderOutput> {
    const contents: any[] = [
      ...input.history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: buildUserParts(input) },
    ];

    const tools = this.resolveToolsForTurn(input);
    const deadlineMs = Date.now() + this.config.timeoutMs;
    const state = {
      collectedCards: [] as AiListingCard[],
      collectedBreederCards: [] as AiBreederCard[],
      collectedStats: input.context.marketStats ?? null,
      toolSearchExecuted: false,
      toolSearchFailed: false,
    };

    let accumulated = '';
    let activeModel: string | undefined;

    try {
      // Allow bounded tool-calling rounds, streaming any text immediately if the model answers directly
      for (let round = 0; round < 3; round += 1) {
        if (input.signal?.aborted) {
          return {
            text: accumulated,
            provider: 'gemini',
            toolSearchExecuted: state.toolSearchExecuted,
            ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
            ...(state.collectedBreederCards.length
              ? { breederCards: state.collectedBreederCards }
              : {}),
            ...(state.collectedStats ? { stats: state.collectedStats } : {}),
            interrupted: true,
          };
        }

        const useToolsThisRound = round < 2 ? tools : undefined;
        const roundResult = await this.runStreamRoundWithRetry({
          contents,
          systemInstruction: input.systemInstruction,
          tools: useToolsThisRound,
          deadlineMs,
          signal: input.signal,
          preferredModel: activeModel,
          allowModelFallback: !accumulated,
          onDelta: (delta) => {
            accumulated += delta;
            callbacks.onDelta(delta);
          },
        });
        activeModel = roundResult.modelUsed;

        if (input.signal?.aborted) {
          return {
            text: accumulated,
            provider: 'gemini',
            toolSearchExecuted: state.toolSearchExecuted,
            ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
            ...(state.collectedBreederCards.length
              ? { breederCards: state.collectedBreederCards }
              : {}),
            ...(state.collectedStats ? { stats: state.collectedStats } : {}),
            interrupted: true,
          };
        }

        if (
          roundResult.roundFunctionCalls.length === 0 ||
          !this.repo ||
          round >= 2
        ) {
          break;
        }

        const responseParts = await this.executeFunctionCalls(
          roundResult.roundFunctionCalls,
          input,
          state
        );
        callbacks.onMeta?.({
          ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
          ...(state.collectedStats ? { stats: state.collectedStats } : {}),
        });
        contents.push({
          role: 'model',
          parts:
            roundResult.lastModelContentParts.length > 0
              ? roundResult.lastModelContentParts
              : roundResult.roundFunctionCalls.map((fc) => ({ functionCall: fc })),
        });
        contents.push({ role: 'user', parts: responseParts });
      }

      const trimmed = accumulated.trim();
      if (!trimmed) {
        throw new AiProviderUpstreamError(
          502,
          'لم يتمكن المساعد من توليد رد واضح، يرجى إعادة صياغة سؤالك.',
          'ai_empty_response'
        );
      }

      return {
        text: trimmed,
        provider: 'gemini',
        toolSearchExecuted: state.toolSearchExecuted,
        ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
        ...(state.collectedBreederCards.length ? { breederCards: state.collectedBreederCards } : {}),
        ...(state.collectedStats ? { stats: state.collectedStats } : {}),
      };
    } catch (err) {
      if (input.signal?.aborted && accumulated.trim()) {
        return {
          text: accumulated.trim(),
          provider: 'gemini',
          toolSearchExecuted: state.toolSearchExecuted,
          ...(state.toolSearchExecuted ? { cards: state.collectedCards } : {}),
          ...(state.collectedBreederCards.length
            ? { breederCards: state.collectedBreederCards }
            : {}),
          ...(state.collectedStats ? { stats: state.collectedStats } : {}),
          interrupted: true,
        };
      }
      throw mapGeminiError(err);
    }
  }

  async transcribeAudio(params: {
    audioBuffer: Buffer;
    mimeType: string;
    locale?: 'ar' | 'en';
    signal?: AbortSignal;
  }): Promise<string> {
    const deadlineMs = Date.now() + this.config.timeoutMs;
    const prompt =
      params.locale === 'en'
        ? 'Transcribe this speech accurately into plain text (Arabic/Saudi dialect or English). Return only the transcript with no extra commentary.'
        : 'حوّل هذا التسجيل الصوتي إلى نص عربي أو إنجليزي بدقة مع احترام اللهجة السعودية عند وجودها، وأعد النص المفرغ فقط دون مقدمات.';
    try {
      const response = await this.runWithDeadline(
        this.client.models.generateContent({
          model: DEFAULT_STT_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: params.mimeType,
                  data: params.audioBuffer.toString('base64'),
                },
              },
              { text: prompt },
            ],
          },
          config: params.signal ? { abortSignal: params.signal } : undefined,
        }),
        deadlineMs,
        params.signal
      );
      return (response.text || '').trim();
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  async synthesizeSpeech(params: {
    text: string;
    locale?: 'ar' | 'en';
    signal?: AbortSignal;
  }): Promise<{ audioBase64: string; mimeType: string }> {
    const deadlineMs = Date.now() + this.config.timeoutMs;
    try {
      const response = await this.runWithDeadline(
        this.client.models.generateContent({
          model: DEFAULT_TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: params.text,
                  speechMetadata: {
                    style:
                      params.locale === 'en'
                        ? 'Clear, warm, helpful marketplace assistant'
                        : 'واضح وهادئ وودود باللهجة العربية الفصحى الميسرة',
                  },
                } as any,
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
            ...(params.signal ? { abortSignal: params.signal } : {}),
          },
        }),
        deadlineMs,
        params.signal
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new AiProviderUpstreamError(
          502,
          'تعذر تحويل الرد إلى صوت حالياً.',
          'ai_tts_empty'
        );
      }
      return { audioBase64: base64Audio, mimeType: 'audio/wav' };
    } catch (err) {
      throw mapGeminiError(err);
    }
  }
}
