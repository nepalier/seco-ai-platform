'use strict';
const {KnowledgeService}=require('../services/KnowledgeService');
exports.reindex=async(req,res,next)=>{try{const result=await KnowledgeService.reindex();res.status(200).json({success:true,...result});}catch(error){next(error);}};
exports.search=async(req,res,next)=>{try{const results=await KnowledgeService.search(req.query.q,req.query.limit);res.status(200).json({success:true,query:String(req.query.q||'').trim(),count:results.length,results});}catch(error){next(error);}};
