/** Knowledge manager route and form validation. */
'use strict';const {body,param}=require('express-validator');
const knowledgeIdValidation=[param('id').isInt({min:1}).withMessage('Invalid knowledge document ID.').toInt()];
const knowledgeEditValidation=[...knowledgeIdValidation,body('originalName').trim().isLength({min:1,max:255}).withMessage('Document name is required.'),body('categoryId').isInt({min:1}).withMessage('Select a category.').toInt(),body('status').isIn(['ready','archived']).withMessage('Invalid document status.'),body('content').optional({values:'falsy'}).isLength({max:1000000}).withMessage('Content is too large.')];
module.exports={knowledgeIdValidation,knowledgeEditValidation};
