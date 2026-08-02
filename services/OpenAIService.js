/**
 * Production OpenAI provider adapter for the SECO AI Gateway.
 *
 * @module services/OpenAIService
 */

'use strict';

const OpenAI = require('openai');
const { AIProvider } = require('./AIProvider');
const { aiConfig } = require('../config/ai');
const { logger } = require('../config/logger');

const DEFAULT_MAX_RETRIES = 2;

/**
 * Parse a bounded non-negative retry count.
 *
 * @returns {number} SDK retry count between zero and five.
 */
function getMaxRetries() {
  const value = Number(process.env.OPENAI_MAX_RETRIES ?? DEFAULT_MAX_RETRIES);

  if (!Number.isInteger(value) || value < 0 || value > 5) {
    throw new Error('OPENAI_MAX_RETRIES must be an integer between 0 and 5.');
  }

  return value;
}

/** Official OpenAI SDK implementation. */
class OpenAIService extends AIProvider {
  /**
   * Create a lazily initialized OpenAI provider.
   *
   * @param {{client?: OpenAI}} [options] Optional client injection for tests.
   */
  constructor(options = {}) {
    super('openai');
    this.client = options.client || null;
    this.maxRetries = getMaxRetries();
  }

  /**
   * Return whether an OpenAI credential is configured.
   *
   * @returns {boolean}
   */
  isConfigured() {
    return Boolean(aiConfig.keys.openai);
  }

  /**
   * Return the singleton official SDK client.
   *
   * @returns {OpenAI}
   */
  getClient() {
    if (!this.client) {
      this.client = new OpenAI({
        apiKey: aiConfig.keys.openai,
        timeout: aiConfig.timeoutMs,
        maxRetries: this.maxRetries,
      });
    }

    return this.client;
  }

  /**
   * Send a provider-neutral conversation through Chat Completions.
   *
   * The return object includes rich gateway metadata and backward-compatible
   * normalized fields used by `AIRouter`.
   *
   * @param {{
   *   systemPrompt: string,
   *   messages: Array<{role: 'user'|'assistant', content: string}>
   * }} request Prompt and conversation messages.
   * @returns {Promise<{
   *   provider: 'openai',
   *   latency: number,
   *   tokenUsage: {prompt: number, completion: number, total: number},
   *   response: string,
   *   text: string,
   *   promptTokens: number,
   *   completionTokens: number,
   *   model: string
   * }>} Normalized OpenAI response.
   */
  async sendMessage({ systemPrompt, messages }) {
    const startedAt = Date.now();

    try {
      const completion = await this.getClient().chat.completions.create({
        model: aiConfig.models.openai,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages,
        ],
        temperature: aiConfig.temperature,
        max_completion_tokens: aiConfig.maxTokens,
      });

      const latency = Date.now() - startedAt;
      const response = completion.choices[0]?.message?.content?.trim() || '';
      const promptTokens = Number(completion.usage?.prompt_tokens || 0);
      const completionTokens = Number(completion.usage?.completion_tokens || 0);
      const totalTokens = Number(completion.usage?.total_tokens || promptTokens + completionTokens);

      if (!response) {
        const error = new Error('OpenAI returned an empty response.');
        error.code = 'EMPTY_AI_RESPONSE';
        throw error;
      }

      logger.info({
        event: 'openai_request_succeeded',
        provider: this.getName(),
        model: completion.model || aiConfig.models.openai,
        latency,
        promptTokens,
        completionTokens,
        totalTokens,
        requestId: completion._request_id,
      });

      return {
        provider: this.getName(),
        latency,
        tokenUsage: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
        },
        response,
        text: response,
        promptTokens,
        completionTokens,
        model: completion.model || aiConfig.models.openai,
      };
    } catch (error) {
      const latency = Date.now() - startedAt;

      logger.error({
        event: 'openai_request_failed',
        provider: this.getName(),
        model: aiConfig.models.openai,
        latency,
        maxRetries: this.maxRetries,
        status: error.status,
        code: error.code,
        errorName: error.name,
        requestId: error.request_id,
        message: error.message,
      });

      throw error;
    }
  }

  /**
   * Verify API credentials and configured-model access.
   *
   * @returns {Promise<'OK'|'ERROR'|'NOT_CONFIGURED'>} Provider health.
   */
  async healthCheck() {
    if (!this.isConfigured()) {
      return 'NOT_CONFIGURED';
    }

    const startedAt = Date.now();

    try {
      await this.getClient().models.retrieve(aiConfig.models.openai, {
        timeout: Math.min(aiConfig.timeoutMs, 10000),
        maxRetries: 1,
      });

      logger.info({
        event: 'openai_health_check_succeeded',
        provider: this.getName(),
        latency: Date.now() - startedAt,
      });

      return 'OK';
    } catch (error) {
      logger.warn({
        event: 'openai_health_check_failed',
        provider: this.getName(),
        latency: Date.now() - startedAt,
        status: error.status,
        code: error.code,
        errorName: error.name,
      });

      return 'ERROR';
    }
  }
}

module.exports = { OpenAIService };
