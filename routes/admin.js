/**
 * Administrative routes.
 * @module routes/admin
 */

const express = require('express');
const { dashboard } = require('../controllers/AdminController');

const router = express.Router();

router.get('/dashboard', dashboard);

module.exports = { router };
