/**
 * Knowledge controller.
 * @module controllers/KnowledgeController
 */

const { successResponse } = require('../middleware/response');

/**
 * Handles knowledge search requests.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function search(req, res) {
  res.json(
    successResponse('Knowledge search completed', {
      status: 'OK',
      action: 'search',
    })
  );
}

module.exports = { search };
