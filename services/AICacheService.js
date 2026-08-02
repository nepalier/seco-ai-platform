/** Two-level memory and MySQL AI cache. @module services/AICacheService */
const crypto=require('crypto');const {LRUCache}=require('lru-cache');const {AICache}=require('../models/AICache');const {aiConfig}=require('../config/ai');const memory=new LRUCache({max:500,ttl:aiConfig.cacheTtlSeconds*1000});
/** Hash normalized question and knowledge to avoid cross-context cache pollution. */ function keyFor(question,knowledge){return crypto.createHash('sha256').update(JSON.stringify({q:question.trim().toLowerCase(),k:knowledge.map(x=>[x.id,x.updatedAt||x.content])})).digest('hex');}
/** Read cache; database outages degrade to a miss. */ async function get(hash){const local=memory.get(hash);if(local)return local;try{const stored=await AICache.find(hash);if(stored)memory.set(hash,stored);return stored;}catch(_){return null;}}
/** Write memory immediately and persist when available. */ async function put(hash,answer,provider){const entry={answer,provider};memory.set(hash,entry);try{await AICache.put({hash,answer,provider,expiresAt:new Date(Date.now()+aiConfig.cacheTtlSeconds*1000)});}catch(_){/* Cache failure must not fail an AI response. */}}
module.exports={keyFor,get,put};
