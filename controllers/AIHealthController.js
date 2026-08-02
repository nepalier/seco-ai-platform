'use strict';
const {AIProviderHealth}=require('../services/AIProviderHealth');
exports.health=async(req,res,next)=>{try{const result=await AIProviderHealth.checkAll();res.set('Cache-Control','no-store');res.status(result.status==='OK'?200:503).json(result);}catch(error){next(error);}};
