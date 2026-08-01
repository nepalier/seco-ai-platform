/**
 * AI provider configuration for external model integrations.
 * @module config/ai
 */

const aiConfig = Object.freeze({
  openAiApiKey: process.env.OPENAI_API_KEY || '',
  googleApiKey: process.env.GOOGLE_API_KEY || '',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
});

module.exports = { aiConfig };
