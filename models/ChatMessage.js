/** Customer chat message model. @module models/ChatMessage */
const { getPool } = require('../config/database');
class ChatMessage {
  /** Persist a message. */ static async create(conversationId,sender,message){const [r]=await getPool().execute('INSERT INTO chat_messages(conversation_id,sender,message) VALUES(?,?,?)',[conversationId,sender,message]);const [rows]=await getPool().execute('SELECT id,sender,message,created_at AS createdAt FROM chat_messages WHERE id=?',[r.insertId]);return rows[0];}
  /** Fetch ordered history. */ static async history(conversationId,limit=200){const [rows]=await getPool().execute('SELECT id,sender,message,created_at AS createdAt FROM chat_messages WHERE conversation_id=? ORDER BY id ASC LIMIT ?',[conversationId,limit]);return rows;}
}
module.exports = { ChatMessage };
