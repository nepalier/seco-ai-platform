/**
 * Production Anthropic Claude provider adapter for the SECO AI Gateway.
 *
 * @module services/ClaudeService
 */

'use strict';

const Anthropic = require('@anthropic-ai/sdk');
const { AIProvider } = require('./AIProvider');
const { aiConfig } = require('../config/ai');
const { logger } = require('../config/logger');

/**
 * Return a bounded SDK retry count.
 *
 * @returns {number} Retry count between zero and five.
 */
function getMaxRetries() {
  const retries = Number(process.env.ANTHROPIC_MAX_RETRIES ?? 2);

  if (!Number.isInteger(retries) || retries < 0 || retries > 5) {
    throw new Error('ANTHROPIC_MAX_RETRIES must be an integer between 0 and 5.');
  }

  return retries;
}

/** Official Anthropic SDK implementation. */
class ClaudeService extends AIProvider {
  /**
   * Create a lazily initialized Claude provider.
   *
   * @param {{client?: Anthropic}} [options] Optional client injection for tests.
   */
  constructor(options = {}) {
    super('claude');
    this.client = options.client || null;
    this.maxRetries = getMaxRetries();
  }

  /**
   * Return whether Anthropic credentials are configured.
   *
   * @returns {boolean}
   */
  isConfigured() {
    return Boolean(aiConfig.keys.claude);
  }

  /**
   * Return the singleton official SDK client.
   *
   * @returns {Anthropic}
   */
  getClient() {
    if (!this.client) {
      this.client = new Anthropic({
        apiKey: aiConfig.keys.claude,
        timeout: aiConfig.timeoutMs,
        maxRetries: this.maxRetries,
      });
    }

    return this.client;
  }

  /**
   * Send a provider-neutral conversation through the Claude Messages API.
   *
   * @param {{
   *   systemPrompt: string,
   *   messages: Array<{role: 'user'|'assistant', content: string}>
   * }} request Provider-neutral prompt.
   * @returns {Promise<{
   *   provider: 'claude',
   *   latency: number,
   *   usage: {input: number, output: number, total: number},
   *   response: string,
   *   text: string,
   *   promptTokens: number,
   *   completionTokens: number,
   *   model: string
   * }>} Normalized Claude response.
   */
  async sendMessage({ systemPrompt, messages }) {
    const startedAt = Date.now();

    try {
      const message = await this.getClient().messages.create({
        model: aiConfig.models.claude,
        system: systemPrompt,
        messages,
        max_tokens: aiConfig.maxTokens,
        temperature: aiConfig.temperature,
      });

      const latency = Date.now() - startedAt;
      const response = message.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('\n')
        .trim();
      const inputTokens = Number(message.usage?.input_tokens || 0);
      const outputTokens = Number(message.usage?.output_tokens || 0);
      const totalTokens = inputTokens + outputTokens;

      if (!response) {
        const error = new Error('Claude returned an empty response.');
        error.code = 'EMPTY_AI_RESPONSE';
        throw error;
      }

      logger.info({
        event: 'claude_request_succeeded',
        provider: this.getName(),
        model: message.model || aiConfig.models.claude,
        latency,
        inputTokens,
        outputTokens,
        totalTokens,
        requestId: message._request_id,
      });

      return {
        provider: this.getName(),
        latency,
        usage: {
          input: inputTokens,
          output: outputTokens,
          total: totalTokens,
        },
        response,
        text: response,
        promptTokens: inputTokens,
        completionTokens: outputTokens,
        model: message.model || aiConfig.models.claude,
      };
    } catch (error) {
      logger.error({
        event: 'claude_request_failed',
        provider: this.getName(),
        model: aiConfig.models.claude,
        latency: Date.now() - startedAt,
        maxRetries: this.maxRetries,
        status: error.status,
        code: error.code,
        errorName: error.name,
        requestId: error.request_id,
      });

      throw error;
    }
  }

  /**
   * Verify Anthropic credentials and configured-model access.
   *
   * @returns {Promise<'OK'|'ERROR'|'NOT_CONFIGURED'>} Provider health.
   */
  async healthCheck() {
    if (!this.isConfigured()) {
      return 'NOT_CONFIGURED';
    }

    const startedAt = Date.now();

    try {
      await this.getClient().models.retrieve(aiConfig.models.claude, {
        timeout: Math.min(aiConfig.timeoutMs, 10000),
        maxRetries: 1,
      });

      logger.info({
        event: 'claude_health_check_succeeded',
        provider: this.getName(),
        latency: Date.now() - startedAt,
      });

      return 'OK';
    } catch (error) {
      logger.warn({
        event: 'claude_health_check_failed',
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

module.exports = { ClaudeService };
