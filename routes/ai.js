/**
 * AI Gateway route registration.
 *
 * Mounted at `/api/ai` by `routes/index.js`.
 *
 * @module routes/ai
 */

'use strict';

const express = require('express');
const { query } = require('express-validator');
const {
  health,
  providers,
  usage,
} = require('../controllers/AIHealthController');
const { authenticate } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.get('/health', health);
router.get('/providers', providers);
router.get(
  '/usage',
  authenticate,
  authorize(['administrator', 'manager']),
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 500 })
      .withMessage('Limit must be an integer between 1 and 500.')
      .toInt(),
  ],
  validate,
  usage
);

module.exports = { router };
