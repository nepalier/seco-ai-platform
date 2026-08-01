/**
 * Knowledge model definition.
 * @module models/Knowledge
 */

class Knowledge {
  constructor({ id, title = '', body = '', category = 'general' }) {
    this.id = id;
    this.title = title;
    this.body = body;
    this.category = category;
  }
}

module.exports = { Knowledge };
