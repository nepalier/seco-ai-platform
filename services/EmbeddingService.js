/**
 * Placeholder contract for future semantic embedding support.
 * No external provider is called until an implementation is explicitly injected.
 * @module services/EmbeddingService
 */
'use strict';

class EmbeddingService {
  /** @param {object} [provider] Future embedding provider implementation. */
  constructor(provider = null) { this.provider = provider; }

  /** Return whether semantic embeddings are currently configured. */
  isConfigured() { return Boolean(this.provider?.embed); }

  /** Generate embeddings through an explicitly configured provider. */
  async embed(texts) {
    if (!Array.isArray(texts) || !texts.length || texts.some((text) => typeof text !== 'string' || !text.trim())) {
      throw new TypeError('texts must be a non-empty array of strings.');
    }
    if (!this.isConfigured()) {
      const error = new Error('Embedding provider is not configured.');
      error.code = 'EMBEDDING_NOT_CONFIGURED';
      throw error;
    }
    return this.provider.embed(texts);
  }

  /** Report placeholder/provider readiness without exposing credentials. */
  async healthCheck() {
    if (!this.isConfigured()) return { status: 'NOT_CONFIGURED' };
    return this.provider.healthCheck ? this.provider.healthCheck() : { status: 'OK' };
  }
}

module.exports = { EmbeddingService, embeddingService: new EmbeddingService() };

