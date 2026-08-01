/**
 * Chat feature routes.
 * @module routes/chat
 */

const express = require('express');
const { sendMessage } = require('../controllers/ChatController');

const router = express.Router();

router.post('/message', sendMessage);

module.exports = { router };
