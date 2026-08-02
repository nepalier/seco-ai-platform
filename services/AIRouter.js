/**
 * Production multi-provider router for the SECO AI Gateway.
 *
 * @module services/AIRouter
 */

'use strict';

const { OpenAIService } = require('./OpenAIService');
const { GeminiService } = require('./GeminiService');
const { ClaudeService } = require('./ClaudeService');
const { calculateCost } = require('./CostCalculator');
const { logUsage } = require('./UsageLogger');
const cacheService = require('./AICacheService');
const { logger } = require('../config/logger');
const { AppError } = require('../middleware/errorHandler');
const { aiConfig } = require('../config/ai');

/**
 * Normalize token data returned by any provider adapter.
 *
 * @param {object} result Provider response.
 * @returns {{prompt: number, completion: number, total: number}}
 */
function normalizeTokens(result) {
  const prompt = Number(
    result.promptTokens ?? result.tokenUsage?.prompt ?? result.usage?.input ?? result.usage?.prompt ?? 0
  );
  const completion = Number(
    result.completionTokens
      ?? result.tokenUsage?.completion
      ?? result.usage?.output
      ?? result.usage?.completion
      ?? 0
  );
  const reportedTotal = Number(result.tokenUsage?.total ?? result.usage?.total);

  return {
    prompt: Number.isFinite(prompt) ? prompt : 0,
    completion: Number.isFinite(completion) ? completion : 0,
    total: Number.isFinite(reportedTotal) ? reportedTotal : prompt + completion,
  };
}

/**
 * Route AI requests through configured providers with automatic fallback.
 */
class AIRouter {
  /**
   * Create an AI router.
   *
   * Dependencies are injectable so fallback and failure behavior can be tested
   * without external API calls or database writes.
   *
   * @param {Array<object>} [providers] Provider implementations.
   * @param {{cache?: object, logUsage?: Function}} [dependencies]
   */
  constructor(
    providers = [new OpenAIService(), new GeminiService(), new ClaudeService()],
    dependencies = {}
  ) {
    this.providers = providers;
    this.cache = dependencies.cache || cacheService;
    this.logUsage = dependencies.logUsage || logUsage;
  }

  /**
   * Resolve providers with `DEFAULT_AI_PROVIDER` first, followed by remaining
   * providers in OpenAI, Gemini, Claude order.
   *
   * @returns {Array<object>} Ordered provider implementations.
   */
  orderedProviders() {
    const priority = [
      aiConfig.defaultProvider,
      ...aiConfig.priority.filter((name) => name !== aiConfig.defaultProvider),
    ];

    return priority
      .map((name) => this.providers.find((provider) => provider.getName() === name))
      .filter(Boolean);
  }

  /**
   * Return credential-safe provider metadata.
   *
   * @returns {Array<{name: string, configured: boolean, priority: number}>}
   */
  providersInfo() {
    return this.orderedProviders().map((provider, index) => ({
      name: provider.getName(),
      configured: provider.isConfigured(),
      priority: index + 1,
    }));
  }

  /**
   * Route a prompt, falling back whenever a configured provider fails.
   *
   * @param {{
   *   conversationId?: string|null,
   *   question: string,
   *   knowledge?: Array<object>,
   *   prompt: {systemPrompt: string, messages: Array<object>}
   * }} request Gateway request.
   * @returns {Promise<{
   *   provider: string,
   *   latency: number,
   *   response: string,
   *   tokens: {prompt: number, completion: number, total: number},
   *   cost: number,
   *   cached: boolean,
   *   answer: string,
   *   promptTokens: number,
   *   completionTokens: number
   * }>} Normalized gateway response.
   */
  async send({ conversationId = null, question, knowledge = [], prompt }) {
    const gatewayStartedAt = Date.now();
    const cacheKey = this.cache.keyFor(question, knowledge);

    logger.info({
      event: 'ai_gateway_request_started',
      conversationId,
      defaultProvider: aiConfig.defaultProvider,
    });

    const cachedResult = await this.cache.get(cacheKey);

    if (cachedResult) {
      const latency = Date.now() - gatewayStartedAt;
      const tokens = { prompt: 0, completion: 0, total: 0 };

      logger.info({
        event: 'ai_gateway_cache_hit',
        conversationId,
        provider: cachedResult.provider,
        latency,
      });

      return {
        provider: cachedResult.provider,
        latency,
        response: cachedResult.answer,
        tokens,
        cost: 0,
        cached: true,
        answer: cachedResult.answer,
        promptTokens: 0,
        completionTokens: 0,
      };
    }

    const failures = [];

    for (const provider of this.orderedProviders()) {
      const providerName = provider.getName();

      if (!provider.isConfigured()) {
        failures.push({ provider: providerName, code: 'NOT_CONFIGURED' });
        logger.warn({
          event: 'ai_provider_skipped',
          conversationId,
          provider: providerName,
          reason: 'NOT_CONFIGURED',
        });
        continue;
      }

      const providerStartedAt = Date.now();

      logger.info({
        event: 'ai_provider_attempt_started',
        conversationId,
        provider: providerName,
      });

      try {
        const result = await provider.sendMessage(prompt);
        const response = String(result.response ?? result.text ?? '').trim();

        if (!response) {
          const error = new Error('Provider returned an empty response.');
          error.code = 'EMPTY_AI_RESPONSE';
          throw error;
        }

        const latency = Number(result.latency) || Date.now() - providerStartedAt;
        const tokens = normalizeTokens(result);
        const cost = calculateCost(providerName, tokens.prompt, tokens.completion);

        await this.logUsage({
          conversationId,
          provider: providerName,
          model: result.model,
          promptTokens: tokens.prompt,
          completionTokens: tokens.completion,
          cost,
          latency,
          status: 'success',
        });

        await this.cache.put(cacheKey, response, providerName);

        logger.info({
          event: 'ai_gateway_request_succeeded',
          conversationId,
          provider: providerName,
          latency,
          tokens: tokens.total,
          cost,
          fallbackCount: failures.length,
        });

        return {
          provider: providerName,
          latency,
          response,
          tokens,
          cost,
          cached: false,
          answer: response,
          promptTokens: tokens.prompt,
          completionTokens: tokens.completion,
        };
      } catch (error) {
        const latency = Date.now() - providerStartedAt;
        const errorCode = error.code || error.name || 'PROVIDER_ERROR';

        failures.push({ provider: providerName, code: errorCode });

        logger.warn({
          event: 'ai_provider_attempt_failed',
          conversationId,
          provider: providerName,
          latency,
          status: error.status,
          code: errorCode,
        });

        await this.logUsage({
          conversationId,
          provider: providerName,
          promptTokens: 0,
          completionTokens: 0,
          cost: 0,
          latency,
          status: 'failed',
          errorCode,
        });
      }
    }

    logger.error({
      event: 'ai_gateway_request_failed',
      conversationId,
      latency: Date.now() - gatewayStartedAt,
      failures,
    });

    throw new AppError(
      'AI services are temporarily unavailable. Your query will be forwarded to a human representative.',
      503
    );
  }

  /**
   * Check every provider concurrently.
   *
   * @returns {Promise<Record<string, 'OK'|'ERROR'|'NOT_CONFIGURED'>>}
   */
  async health() {
    const statuses = await Promise.all(
      this.providers.map(async (provider) => [provider.getName(), await provider.healthCheck()])
    );

    return Object.fromEntries(statuses);
  }
}

const aiRouter = new AIRouter();

module.exports = {
  AIRouter,
  aiRouter,
  normalizeTokens,
};
