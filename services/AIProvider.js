/**
 * Abstract contract implemented by every SECO AI Gateway provider.
 *
 * @module services/AIProvider
 */

'use strict';

/**
 * Base AI provider interface.
 *
 * JavaScript does not provide native abstract classes, so direct construction
 * and unimplemented method calls are rejected at runtime.
 *
 * @abstract
 */
class AIProvider {
  /**
   * Create a provider interface.
   *
   * @param {string} name Stable provider identifier.
   * @throws {TypeError} When the abstract class is instantiated directly.
   */
  constructor(name) {
    if (new.target === AIProvider) {
      throw new TypeError('AIProvider is abstract and cannot be instantiated directly.');
    }

    if (typeof name !== 'string' || name.trim() === '') {
      throw new TypeError('AI provider name must be a non-empty string.');
    }

    this.name = name.trim().toLowerCase();
  }

  /**
   * Send a normalized conversation request to the provider.
   *
   * @abstract
   * @param {{
   *   systemPrompt: string,
   *   messages: Array<{role: 'user'|'assistant', content: string}>
   * }} request Provider-neutral AI request.
   * @returns {Promise<{
   *   text: string,
   *   promptTokens: number,
   *   completionTokens: number,
   *   model: string
   * }>} Normalized provider response and usage.
   * @throws {Error} When the subclass does not implement the method.
   */
  async sendMessage(request) { // eslint-disable-line no-unused-vars
    throw new Error(`${this.constructor.name}.sendMessage() must be implemented.`);
  }

  /**
   * Check whether the remote provider is available and accessible.
   *
   * @abstract
   * @returns {Promise<'OK'|'ERROR'|'NOT_CONFIGURED'>} Provider health status.
   * @throws {Error} When the subclass does not implement the method.
   */
  async healthCheck() {
    throw new Error(`${this.constructor.name}.healthCheck() must be implemented.`);
  }

  /**
   * Return the stable provider identifier.
   *
   * @returns {string} Provider name.
   */
  getName() {
    return this.name;
  }
}

module.exports = { AIProvider };
