/**
 * Administrative routes.
 * @module routes/admin
 */

const express = require('express');
const { dashboard } = require('../controllers/AdminController');
const { authenticate } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');

const router = express.Router();

router.get('/dashboard', authenticate, authorize('administrator'), dashboard);

module.exports = { router };
