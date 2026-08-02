/**
 * Role-based authorization middleware for the SECO AI Platform.
 *
 * This middleware validates that a request has a decoded authenticated user
 * and enforces one or more allowed roles. It can be used as either a simple
 * role gate or as a factory to produce reusable middleware.
 *
 * @module middleware/authorize
 */

const { logger } = require('../config/logger');
const { UnauthorizedError, ForbiddenError } = require('./errorHandler');

/**
 * Create an authorization middleware that requires one or more roles.
 *
 * @param {string|string[]} allowedRoles
 * @returns {function(import('express').Request, import('express').Response, import('express').NextFunction): void}
 */
function authorize(allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  /**
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   */
  return function authorizeMiddleware(req, res, next) {
    if (!req.user || typeof req.user !== 'object') {
      logger.warn({
        message: 'Authorization failed: unauthenticated request',
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
      });

      return next(new UnauthorizedError('Authentication required.'));
    }

    const userRole = req.user.role || req.user.roles || req.user.userRole;
    const normalizedRoles = Array.isArray(userRole) ? userRole : [userRole];
    const hasRequiredRole = roles.some((role) => normalizedRoles.includes(role));

    if (!hasRequiredRole) {
      logger.warn({
        message: 'Authorization failed: insufficient privileges',
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userId: req.user.id || req.user.userId,
        requiredRoles: roles,
        currentRoles: normalizedRoles,
      });

      return next(new ForbiddenError('You do not have permission to access this resource.'));
    }

    return next();
  };
}

module.exports = { authorize };
