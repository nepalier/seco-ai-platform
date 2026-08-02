/**
 * Chat feature routes.
 * @module routes/chat
 */

const express = require('express');
const { sendMessage } = require('../controllers/ChatController');
const { authenticate } = require('../middleware/authenticate');

const router = express.Router();

router.post('/message', authenticate, sendMessage);

module.exports = { router };
