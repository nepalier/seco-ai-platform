/**
 * Standard API response helpers.
 * @module middleware/response
 */

/**
 * Builds a consistent success response envelope.
 * @param {string} message
 * @param {any} data
 * @returns {{ success: boolean, message: string, data: any }}
 */
function successResponse(message, data = {}) {
  return {
    success: true,
    message,
    data,
  };
}

/**
 * Builds a consistent error response envelope.
 * @param {string} message
 * @param {string[]} errors
 * @returns {{ success: boolean, message: string, errors: string[] }}
 */
function errorResponse(message, errors = []) {
  return {
    success: false,
    message,
    errors,
  };
}

module.exports = { successResponse, errorResponse };
