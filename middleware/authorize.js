/**
 * Authorization middleware stub.
 * @module middleware/authorize
 */

/**
 * Placeholder authorization middleware.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function authorize(req, res, next) {
  next();
}

module.exports = { authorize };
