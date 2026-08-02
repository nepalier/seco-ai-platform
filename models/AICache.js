/** Persistent AI response cache model. @module models/AICache */
const {getPool}=require('../config/database');
class AICache{
  /** Find an unexpired cache entry. */ static async find(hash){const [r]=await getPool().execute('SELECT answer,provider FROM ai_cache WHERE question_hash=? AND expires_at>CURRENT_TIMESTAMP LIMIT 1',[hash]);return r[0]||null;}
  /** Upsert a cache entry. */ static async put({hash,answer,provider,expiresAt}){await getPool().execute('INSERT INTO ai_cache(question_hash,answer,provider,expires_at) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE answer=VALUES(answer),provider=VALUES(provider),expires_at=VALUES(expires_at)',[hash,answer,provider,expiresAt]);}
}
module.exports={AICache};
