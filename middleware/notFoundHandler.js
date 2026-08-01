/**
 * Middleware that handles requests for unknown routes.
 * @module middleware/notFoundHandler
 */

const { errorResponse } = require('./response');

/**
 * Returns a 404 response for unresolved routes.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function notFoundHandler(req, res, next) {
  const message = `Route not found: ${req.originalUrl}`;
  res.status(404).json(errorResponse(message, [message]));
}

module.exports = { notFoundHandler };
