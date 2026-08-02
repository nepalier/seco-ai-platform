/**
 * Production Google Gemini provider adapter for the SECO AI Gateway.
 *
 * @module services/GeminiService
 */

'use strict';

const { GoogleGenAI } = require('@google/genai');
const { AIProvider } = require('./AIProvider');
const { aiConfig } = require('../config/ai');
const { logger } = require('../config/logger');

/**
 * Return a bounded Gemini request-attempt count.
 *
 * @returns {number} Total attempts, including the initial request.
 */
function getMaxAttempts() {
  const attempts = Number(process.env.GEMINI_MAX_ATTEMPTS || 3);

  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 5) {
    throw new Error('GEMINI_MAX_ATTEMPTS must be an integer between 1 and 5.');
  }

  return attempts;
}

/** Official Google Gen AI SDK implementation. */
class GeminiService extends AIProvider {
  /**
   * Create a lazily initialized Gemini provider.
   *
   * @param {{client?: GoogleGenAI}} [options] Optional client injection for tests.
   */
  constructor(options = {}) {
    super('gemini');
    this.client = options.client || null;
    this.maxAttempts = getMaxAttempts();
  }

  /**
   * Return whether Gemini credentials are configured.
   *
   * @returns {boolean}
   */
  isConfigured() {
    return Boolean(aiConfig.keys.gemini);
  }

  /**
   * Return the singleton official SDK client.
   *
   * @returns {GoogleGenAI}
   */
  getClient() {
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: aiConfig.keys.gemini });
    }

    return this.client;
  }

  /**
   * Convert provider-neutral roles into Gemini content roles.
   *
   * @param {Array<{role: 'user'|'assistant', content: string}>} messages
   * @returns {Array<{role: 'user'|'model', parts: Array<{text: string}>}>}
   */
  normalizeMessages(messages) {
    return messages.map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));
  }

  /**
   * Generate a response using the configured Gemini model.
   *
   * @param {{
   *   systemPrompt: string,
   *   messages: Array<{role: 'user'|'assistant', content: string}>
   * }} request Provider-neutral prompt.
   * @returns {Promise<{
   *   provider: 'gemini',
   *   latency: number,
   *   usage: {prompt: number, completion: number, total: number},
   *   response: string,
   *   text: string,
   *   promptTokens: number,
   *   completionTokens: number,
   *   model: string
   * }>} Normalized Gemini response.
   */
  async sendMessage({ systemPrompt, messages }) {
    const startedAt = Date.now();

    try {
      const result = await this.getClient().models.generateContent({
        model: aiConfig.models.gemini,
        contents: this.normalizeMessages(messages),
        config: {
          systemInstruction: systemPrompt,
          temperature: aiConfig.temperature,
          maxOutputTokens: aiConfig.maxTokens,
          httpOptions: {
            timeout: aiConfig.timeoutMs,
            retryOptions: {
              attempts: this.maxAttempts,
              initialDelay: 0.5,
              maxDelay: 8,
              expBase: 2,
              jitter: 0.5,
              httpStatusCodes: [408, 429, 500, 502, 503, 504],
            },
          },
        },
      });

      const latency = Date.now() - startedAt;
      const response = String(result.text || '').trim();
      const promptTokens = Number(result.usageMetadata?.promptTokenCount || 0);
      const completionTokens = Number(result.usageMetadata?.candidatesTokenCount || 0);
      const totalTokens = Number(
        result.usageMetadata?.totalTokenCount || promptTokens + completionTokens
      );

      if (!response) {
        const error = new Error('Gemini returned an empty response.');
        error.code = 'EMPTY_AI_RESPONSE';
        throw error;
      }

      logger.info({
        event: 'gemini_request_succeeded',
        provider: this.getName(),
        model: result.modelVersion || aiConfig.models.gemini,
        latency,
        promptTokens,
        completionTokens,
        totalTokens,
      });

      return {
        provider: this.getName(),
        latency,
        usage: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
        },
        response,
        text: response,
        promptTokens,
        completionTokens,
        model: result.modelVersion || aiConfig.models.gemini,
      };
    } catch (error) {
      logger.error({
        event: 'gemini_request_failed',
        provider: this.getName(),
        model: aiConfig.models.gemini,
        latency: Date.now() - startedAt,
        maxAttempts: this.maxAttempts,
        status: error.status,
        code: error.code,
        errorName: error.name,
      });

      throw error;
    }
  }

  /**
   * Verify Gemini credentials and configured-model access.
   *
   * @returns {Promise<'OK'|'ERROR'|'NOT_CONFIGURED'>} Provider health.
   */
  async healthCheck() {
    if (!this.isConfigured()) {
      return 'NOT_CONFIGURED';
    }

    const startedAt = Date.now();

    try {
      await this.getClient().models.get({
        model: aiConfig.models.gemini,
        config: {
          httpOptions: {
            timeout: Math.min(aiConfig.timeoutMs, 10000),
            retryOptions: { attempts: 2 },
          },
        },
      });

      logger.info({
        event: 'gemini_health_check_succeeded',
        provider: this.getName(),
        latency: Date.now() - startedAt,
      });

      return 'OK';
    } catch (error) {
      logger.warn({
        event: 'gemini_health_check_failed',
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

module.exports = { GeminiService };
