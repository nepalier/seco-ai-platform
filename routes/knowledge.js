/**
 * Knowledge routes.
 * @module routes/knowledge
 */

const express = require('express');
const { search } = require('../controllers/KnowledgeController');
const { authenticate } = require('../middleware/authenticate');

const router = express.Router();

router.get('/search', authenticate, search);

module.exports = { router };
