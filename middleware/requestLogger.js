/**
 * Request logging middleware.
 * @module middleware/requestLogger
 */

const { logger } = require('../config/logger');

/**
 * Logs each incoming request.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function requestLogger(req, res, next) {
  logger.info({ method: req.method, url: req.originalUrl });
  next();
}

module.exports = { requestLogger };
