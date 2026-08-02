/** Protect destructive knowledge reindex operations with a deployment token. */
'use strict';
const {timingSafeEqual}=require('node:crypto');
function knowledgeReindexAuth(req,res,next){const expected=process.env.KNOWLEDGE_REINDEX_TOKEN||'',provided=String(req.get('authorization')||'').replace(/^Bearer\s+/i,'');const a=Buffer.from(expected),b=Buffer.from(provided);if(!expected||expected.startsWith('CHANGE_')||a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({success:false,message:'Valid reindex authorization is required.'});next();}
module.exports={knowledgeReindexAuth};
