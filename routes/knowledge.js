/**
 * Knowledge routes.
 * @module routes/knowledge
 */

const express = require('express');
const { search } = require('../controllers/KnowledgeController');

const router = express.Router();

router.get('/search', search);

module.exports = { router };
