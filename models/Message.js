/**
 * Message model definition.
 * @module models/Message
 */

class Message {
  constructor({ id, conversationId, sender = 'user', content = '' }) {
    this.id = id;
    this.conversationId = conversationId;
    this.sender = sender;
    this.content = content;
  }
}

module.exports = { Message };
