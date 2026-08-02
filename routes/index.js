/**
 * Route aggregator for the application.
 * @module routes/index
 */

const express = require('express');
const { getHealth } = require('../controllers/healthController');
const { notFoundHandler } = require('../middleware/notFoundHandler');
const { errorHandler } = require('../middleware/errorHandler');
const { successResponse } = require('../middleware/response');
const { router: apiRouter } = require('./api');
const { router: authRouter } = require('./auth');
const { router: adminRouter } = require('./admin');
const { router: chatRouter } = require('./chat');
const { router: knowledgeRouter } = require('./knowledge');
const { router: usersRouter } = require('./users');
const { router: customerChatRouter } = require('./customerChat');
const { router: aiRouter } = require('./ai');

const router = express.Router();

router.get('/health', getHealth);
router.get('/', (req, res) => {
  res.json(
    successResponse('Application root reached', {
      name: 'SECO AI Platform',
      status: 'running',
      environment: process.env.NODE_ENV || 'development',
    })
  );
});

router.use('/api', apiRouter);
router.use('/auth', authRouter);
router.use('/admin', adminRouter);
router.use('/chat', chatRouter);
router.use('/knowledge', knowledgeRouter);
router.use('/api/users', usersRouter);
router.use('/api/chat', customerChatRouter);
router.use('/api/ai', aiRouter);

router.use(notFoundHandler);
router.use(errorHandler);

module.exports = { router };
