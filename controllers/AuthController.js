/**
 * Authentication controller.
 * @module controllers/AuthController
 */

const { successResponse } = require('../middleware/response');

/**
 * Handles authentication-related requests.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function login(req, res) {
  res.json(
    successResponse('Login successful', {
      status: 'OK',
      action: 'login',
    })
  );
}

module.exports = { login };
