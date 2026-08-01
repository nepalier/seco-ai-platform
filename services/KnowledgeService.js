/**
 * Knowledge domain service.
 * @module services/KnowledgeService
 */

/**
 * Returns a basic knowledge service payload.
 * @returns {{ status: string, service: string }}
 */
function getKnowledgeSummary() {
  return {
    status: 'OK',
    service: 'knowledge',
  };
}

module.exports = { getKnowledgeSummary };
