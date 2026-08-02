/**
 * Middleware that handles requests for unknown routes.
 * @module middleware/notFoundHandler
 */

const { NotFoundError } = require('./errorHandler');

/**
 * Creates a structured 404 error so the centralized global error handler can
 * return the standard JSON response contract.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Route not found: ${req.originalUrl}`));
}

module.exports = { notFoundHandler };
