/**
 * Conversation model definition.
 * @module models/Conversation
 */

class Conversation {
  constructor({ id, userId, title = 'Untitled Conversation' }) {
    this.id = id;
    this.userId = userId;
    this.title = title;
  }
}

module.exports = { Conversation };
