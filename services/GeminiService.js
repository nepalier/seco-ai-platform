/**
 * Service for Gemini-backed operations.
 * @module services/GeminiService
 */

/**
 * Returns a simple response object for Gemini integration.
 * @returns {{ status: string, provider: string }}
 */
function getGeminiResponse() {
  return {
    status: 'OK',
    provider: 'gemini',
  };
}

module.exports = { getGeminiResponse };
