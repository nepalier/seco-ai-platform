/**
 * Service for OpenAI-backed operations.
 * @module services/OpenAIService
 */

/**
 * Returns a simple response object for OpenAI integration.
 * @returns {{ status: string, provider: string }}
 */
function getOpenAIResponse() {
  return {
    status: 'OK',
    provider: 'openai',
  };
}

module.exports = { getOpenAIResponse };
