/** JWT-protected knowledge REST API routes. @module routes/knowledge */
'use strict';

const express = require('express');
const { authenticate } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { uploadDocument } = require('../middleware/UploadMiddleware');
const controller = require('../controllers/KnowledgeController');

const router = express.Router();
const canModify = authorize('administrator', 'manager');

router.use(authenticate);

router.get('/search', controller.search);
router.get('/categories', controller.getCategories);
router.get('/document/:id', controller.getDocument);
router.get('/', controller.list);

router.post('/upload', canModify, uploadDocument, controller.upload);
router.post('/reindex', canModify, controller.reindex);
router.patch('/document/:id', canModify, controller.edit);
router.delete('/document/:id', canModify, controller.deleteKnowledge);

module.exports = { router };

