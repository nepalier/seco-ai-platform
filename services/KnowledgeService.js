/** Database-backed knowledge retrieval service. @module services/KnowledgeService */
const {getPool}=require('../config/database');
/** Search company knowledge using bounded normalized terms. */ async function searchKnowledge(question,limit=5){const terms=[...new Set(String(question).toLowerCase().match(/[a-z0-9]{3,}/g)||[])].slice(0,8);if(!terms.length)return[];const clauses=terms.map(()=>'(title LIKE ? OR content LIKE ?)');const params=terms.flatMap(term=>[`%${term}%`,`%${term}%`]);const [rows]=await getPool().execute(`SELECT id,title,content,updated_at AS updatedAt FROM knowledge WHERE ${clauses.join(' OR ')} ORDER BY updated_at DESC LIMIT ?`,[...params,limit]);return rows;}
/** Return service metadata. */ function getKnowledgeSummary(){return{status:'OK',service:'knowledge'};}
module.exports={searchKnowledge,getKnowledgeSummary};
