/**
 * User-related business service.
 * @module services/UserService
 */

/**
 * Returns a basic user service payload.
 * @returns {{ status: string, service: string }}
 */
function getUserSummary() {
  return {
    status: 'OK',
    service: 'user',
  };
}

module.exports = { getUserSummary };
