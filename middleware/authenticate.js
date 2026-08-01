/**
 * Authentication middleware stub.
 * @module middleware/authenticate
 */

/**
 * Placeholder authentication middleware.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function authenticate(req, res, next) {
  next();
}

module.exports = { authenticate };
