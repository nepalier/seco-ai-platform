/** Conversation route validation. */
'use strict';
const {param}=require('express-validator');
const conversationIdValidation=[param('id').trim().isUUID().withMessage('Invalid conversation ID.')];
module.exports={conversationIdValidation};
