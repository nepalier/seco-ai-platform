/**
 * Health controller for readiness checks.
 * @module controllers/healthController
 */

const { successResponse } = require('../middleware/response');

/**
 * Returns the current health status of the service.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function getHealth(req, res) {
  res.status(200).json(
    successResponse('Health check successful', {
      status: 'OK',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  );
}

module.exports = { getHealth };
