/**
 * Service for Claude-backed operations.
 * @module services/ClaudeService
 */

/**
 * Returns a simple response object for Claude integration.
 * @returns {{ status: string, provider: string }}
 */
function getClaudeResponse() {
  return {
    status: 'OK',
    provider: 'claude',
  };
}

module.exports = { getClaudeResponse };
