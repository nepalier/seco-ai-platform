/** Anonymous customer conversation model. @module models/ChatConversation */
const { getPool } = require('../config/database');
class ChatConversation {
  /** Create a conversation. */ static async create(id, visitorId) { await getPool().execute('INSERT INTO chat_conversations(id,visitor_id) VALUES(?,?)',[id,visitorId]); return {id,status:'open'}; }
  /** Find a visitor-owned conversation. */ static async findOwned(id, visitorUuid) { const [rows]=await getPool().execute('SELECT c.id,c.status,c.started_at AS startedAt,c.closed_at AS closedAt FROM chat_conversations c JOIN visitors v ON v.id=c.visitor_id WHERE c.id=? AND v.uuid=? LIMIT 1',[id,visitorUuid]); return rows[0]||null; }
}
module.exports = { ChatConversation };
