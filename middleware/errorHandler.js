/**
 * Centralized error middleware for Express.
 * @module middleware/errorHandler
 */

const { logger } = require('../config/logger');
const { errorResponse } = require('./response');

/**
 * Sends a consistent error response and logs the failure.
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal Server Error' : err.message;
  const errors = Array.isArray(err.errors) && err.errors.length > 0
    ? err.errors
    : [message];

  logger.error({
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    statusCode,
  });

  res.status(statusCode).json(errorResponse(message, errors));
}

module.exports = { errorHandler };
