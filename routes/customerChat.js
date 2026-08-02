/** Public customer-chat routes with validation and rate limiting. @module routes/customerChat */
const express=require('express');const rateLimit=require('express-rate-limit');const {body,param,query}=require('express-validator');const c=require('../controllers/CustomerChatController');const {validate}=require('../middleware/validate');const router=express.Router();
const limiter=rateLimit({windowMs:60*1000,max:30,standardHeaders:true,legacyHeaders:false,message:{success:false,message:'Too many chat requests. Please try again shortly.',errors:['Rate limit exceeded.']}});router.use(limiter);
const uuid=(location)=>location('visitorId').isUUID(4).withMessage('A valid visitor UUID is required.');
router.post('/start',[uuid(body),body('platform').optional().trim().isLength({max:120}),body('language').optional().trim().isLength({max:20})],validate,c.start);
router.post('/message',[body('conversationId').isUUID(4),uuid(body),body('message').isString().trim().isLength({min:1,max:4000})],validate,c.message);
router.get('/history/:conversationId',[param('conversationId').isUUID(4),uuid(query)],validate,c.history);
module.exports={router};
