/**
 * Request validation middleware for the SECO AI Platform.
 *
 * This middleware uses `express-validator` to validate request input and
 * centralizes validation failures into the application error contract.
 *
 * @module middleware/validate
 */

const { validationResult } = require('express-validator');
const { logger } = require('../config/logger');
const { ValidationError } = require('./errorHandler');

/**
 * Validate a request using Express Validator and pass any failures into the
 * centralized error handler.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function validate(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((error) => {
      const field = error.path || error.param || 'unknown';
      return `${field}: ${error.msg}`;
    });

    logger.warn({
      message: 'Validation failed',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      errors: formattedErrors,
    });

    return next(new ValidationError('Validation failed', formattedErrors));
  }

  return next();
}

module.exports = { validate };
