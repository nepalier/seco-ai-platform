/**
 * Admin controller.
 * @module controllers/AdminController
 */

const { successResponse } = require('../middleware/response');

/**
 * Handles admin dashboard requests.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function dashboard(req, res) {
  res.json(
    successResponse('Admin dashboard loaded', {
      status: 'OK',
      action: 'dashboard',
    })
  );
}

module.exports = { dashboard };
