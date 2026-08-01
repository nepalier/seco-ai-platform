/**
 * FAQ model definition.
 * @module models/FAQ
 */

class FAQ {
  constructor({ id, question = '', answer = '' }) {
    this.id = id;
    this.question = question;
    this.answer = answer;
  }
}

module.exports = { FAQ };
