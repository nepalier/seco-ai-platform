/**
 * Request logging middleware.
 * @module middleware/requestLogger
 */

const { logger } = require('../config/logger');

/**
 * Logs each incoming request with structured HTTP metadata.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function requestLogger(req, res, next) {
  const startTime = Date.now();

  res.on('finish', () => {
    logger.http({
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - startTime,
      ip: req.ip,
    });
  });

  next();
}

module.exports = { requestLogger };
