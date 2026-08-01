/**
 * AI routing service to dispatch between providers.
 * @module services/AIRouter
 */

const { getOpenAIResponse } = require('./OpenAIService');
const { getGeminiResponse } = require('./GeminiService');
const { getClaudeResponse } = require('./ClaudeService');

/**
 * Routes a request to a supported AI provider.
 * @param {string} provider
 * @returns {{ status: string, provider: string }}
 */
function routeProvider(provider = 'openai') {
  const providerMap = {
    openai: getOpenAIResponse,
    gemini: getGeminiResponse,
    claude: getClaudeResponse,
  };

  const handler = providerMap[provider] || providerMap.openai;
  return handler();
}

module.exports = { routeProvider };
