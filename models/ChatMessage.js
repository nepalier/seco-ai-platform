/** MySQL customer-chat message model. @module models/ChatMessage */
'use strict';
const { getPool } = require('../config/database');

class ChatMessage {
  /** Persist and return a message using parameterized queries. */
  static async create(conversationId, sender, message) {
    const [result] = await getPool().execute(
      'INSERT INTO chat_messages (conversation_id, sender, message) VALUES (?, ?, ?)',
      [conversationId, sender, message]
    );
    const [rows] = await getPool().execute(
      'SELECT id, sender, message, created_at AS createdAt FROM chat_messages WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    return rows[0];
  }

  /** Return the most recent messages in chronological order. */
  static async history(conversationId, limit = 200) {
    const [rows] = await getPool().execute(
      `SELECT id, sender, message, createdAt
       FROM (
         SELECT id, sender, message, created_at AS createdAt
         FROM chat_messages
         WHERE conversation_id = ?
         ORDER BY id DESC
         LIMIT ?
       ) AS recent_messages
       ORDER BY id ASC`,
      [conversationId, Number(limit)]
    );
    return rows;
  }
}

module.exports = { ChatMessage };
