/**
 * Validated, immutable AI Gateway configuration.
 *
 * Secrets remain server-side and are never logged by this module. Loading this
 * module fails fast when the deployment environment is incomplete or invalid.
 * Compatible with Node.js 22, CommonJS, and cPanel environment variables.
 *
 * @module config/ai
 */

'use strict';

const dotenv = require('dotenv');

dotenv.config({ quiet: true });

const SUPPORTED_PROVIDERS = Object.freeze(['openai', 'gemini', 'claude']);

/**
 * Read a required, non-empty environment variable.
 *
 * @param {string} name Environment variable name.
 * @returns {string} Trimmed value.
 * @throws {Error} When the variable is missing or empty.
 */
function requiredString(name) {
  const value = process.env[name];

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`AI configuration error: ${name} is required.`);
  }

  return value.trim();
}

/** Read an optional secret without preventing non-AI parts of the app from starting. */
function optionalString(name) {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Read and validate a required finite number.
 *
 * @param {string} name Environment variable name.
 * @param {object} limits Validation limits.
 * @param {number} limits.min Inclusive minimum.
 * @param {number} limits.max Inclusive maximum.
 * @param {boolean} [limits.integer=false] Require an integer.
 * @returns {number} Validated number.
 * @throws {Error} When the value is missing, malformed, or outside its range.
 */
function requiredNumber(name, { min, max, integer = false }) {
  const rawValue = requiredString(name);
  const value = Number(rawValue);

  if (!Number.isFinite(value) || (integer && !Number.isInteger(value))) {
    throw new Error(`AI configuration error: ${name} must be ${integer ? 'an integer' : 'a number'}.`);
  }

  if (value < min || value > max) {
    throw new Error(`AI configuration error: ${name} must be between ${min} and ${max}.`);
  }

  return value;
}

const defaultProvider = requiredString('DEFAULT_AI_PROVIDER').toLowerCase();

if (!SUPPORTED_PROVIDERS.includes(defaultProvider)) {
  throw new Error(
    `AI configuration error: DEFAULT_AI_PROVIDER must be one of ${SUPPORTED_PROVIDERS.join(', ')}.`
  );
}

/** Provider credentials and model selection. */
const providerConfig = Object.freeze({
  openai: Object.freeze({
    apiKey: optionalString('OPENAI_API_KEY'),
    model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
  }),
  gemini: Object.freeze({
    apiKey: optionalString('GOOGLE_API_KEY'),
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  }),
  claude: Object.freeze({
    apiKey: optionalString('ANTHROPIC_API_KEY'),
    model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-haiku-latest',
  }),
});

/** Complete immutable AI Gateway configuration. */
const aiConfig = Object.freeze({
  defaultProvider,
  priority: Object.freeze([
    defaultProvider,
    ...SUPPORTED_PROVIDERS.filter((provider) => provider !== defaultProvider),
  ]),
  timeoutMs: requiredNumber('AI_TIMEOUT', { min: 1000, max: 120000, integer: true }),
  maxTokens: requiredNumber('MAX_TOKENS', { min: 1, max: 32768, integer: true }),
  temperature: requiredNumber('TEMPERATURE', { min: 0, max: 2 }),
  contextTokens: Number(process.env.AI_CONTEXT_TOKENS || 4000),
  cacheTtlSeconds: Number(process.env.AI_CACHE_TTL || 3600),
  providers: providerConfig,

  // Backward-compatible immutable views consumed by the provider adapters.
  keys: Object.freeze({
    openai: providerConfig.openai.apiKey,
    gemini: providerConfig.gemini.apiKey,
    claude: providerConfig.claude.apiKey,
  }),
  models: Object.freeze({
    openai: providerConfig.openai.model,
    gemini: providerConfig.gemini.model,
    claude: providerConfig.claude.model,
  }),
});

module.exports = {
  aiConfig,
  providerConfig,
  SUPPORTED_PROVIDERS,
};
