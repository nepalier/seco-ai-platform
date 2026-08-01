/**
 * Public API routes.
 * @module routes/api
 */

const express = require('express');
const { successResponse } = require('../middleware/response');

const router = express.Router();

router.get('/status', (req, res) => {
  res.json(successResponse('API status retrieved', { status: 'OK', service: 'api' }));
});

module.exports = { router };
