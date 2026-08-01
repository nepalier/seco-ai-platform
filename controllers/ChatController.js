/**
 * Chat controller.
 * @module controllers/ChatController
 */

const { successResponse } = require('../middleware/response');

/**
 * Handles chat message requests.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function sendMessage(req, res) {
  res.json(
    successResponse('Message sent', {
      status: 'OK',
      action: 'message',
    })
  );
}

module.exports = { sendMessage };
