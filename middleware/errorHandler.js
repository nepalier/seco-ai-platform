/**
 * Centralized global error handler middleware for the SECO AI Platform.
 *
 * This middleware catches all application errors, normalizes them into the
 * standard JSON envelope, logs them using Winston, and hides sensitive stack
 * traces in production while exposing them in development for debugging.
 *
 * @module middleware/errorHandler
 */

const { logger } = require('../config/logger');
const { errorResponse } = require('./response');

/**
 * Base application error used for consistent structured failures.
 * @class AppError
 */
class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} statusCode
   * @param {string[]} [errors]
   */
  constructor(message, statusCode, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

/**
 * Validation failure error.
 * @class ValidationError
 */
class ValidationError extends AppError {
  /**
   * @param {string} message
   * @param {string[]} [errors]
   */
  constructor(message = 'Validation failed', errors = []) {
    super(message, 400, errors.length ? errors : [message]);
    this.name = 'ValidationError';
  }
}

/**
 * Authentication failure error.
 * @class UnauthorizedError
 */
class UnauthorizedError extends AppError {
  /**
   * @param {string} [message]
   */
  constructor(message = 'Unauthorized') {
    super(message, 401, [message]);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Authorization failure error.
 * @class ForbiddenError
 */
class ForbiddenError extends AppError {
  /**
   * @param {string} [message]
   */
  constructor(message = 'Forbidden') {
    super(message, 403, [message]);
    this.name = 'ForbiddenError';
  }
}

/**
 * Database failure error.
 * @class DatabaseError
 */
class DatabaseError extends AppError {
  /**
   * @param {string} message
   * @param {string[]} [errors]
   */
  constructor(message = 'Database error', errors = []) {
    super(message, 500, errors.length ? errors : [message]);
    this.name = 'DatabaseError';
  }
}

/**
 * Resource-not-found failure error.
 * @class NotFoundError
 */
class NotFoundError extends AppError {
  /**
   * @param {string} message
   */
  constructor(message = 'Resource not found') {
    super(message, 404, [message]);
    this.name = 'NotFoundError';
  }
}
/** Resource conflict error. */
class ConflictError extends AppError {
  /** @param {string} message */ constructor(message='Resource already exists'){super(message,409,[message]);this.name='ConflictError';}
}

/**
 * Resolve the HTTP status code for a given error.
 * @param {Error} err
 * @returns {number}
 */
function resolveStatusCode(err) {
  if (err instanceof ValidationError) return 400;
  if (err instanceof UnauthorizedError) return 401;
  if (err instanceof ForbiddenError) return 403;
  if (err instanceof NotFoundError) return 404;
  if (err instanceof ConflictError) return 409;
  if (err instanceof DatabaseError) return 500;
  if (typeof err.statusCode === 'number') return err.statusCode;
  return 500;
}

/**
 * Build a sanitized error response payload.
 * @param {Error} err
 * @param {number} statusCode
 * @returns {{ success: boolean, message: string, errors: string[] }}
 */
function buildErrorPayload(err, statusCode) {
  const message = statusCode === 500 ? 'Internal Server Error' : err.message;
  const errors = Array.isArray(err.errors) && err.errors.length > 0
    ? err.errors
    : [message];

  return errorResponse(message, errors);
}

/**
 * Centralized global Express error handler.
 *
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function errorHandler(err, req, res, next) {
  const statusCode = resolveStatusCode(err);
  const payload = buildErrorPayload(err, statusCode);
  const isProduction = process.env.APP_ENV === 'production' || process.env.NODE_ENV === 'production';

  logger.error({
    message: err.message,
    stack: isProduction ? undefined : err.stack,
    name: err.name,
    method: req.method,
    url: req.originalUrl,
    statusCode,
    ip: req.ip,
  });

  res.status(statusCode).json(payload);
}

module.exports = {
  errorHandler,
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  DatabaseError,
  NotFoundError,
  ConflictError,
};
