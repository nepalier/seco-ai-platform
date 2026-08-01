/**
 * Setting model definition.
 * @module models/Setting
 */

class Setting {
  constructor({ id, key = '', value = '' }) {
    this.id = id;
    this.key = key;
    this.value = value;
  }
}

module.exports = { Setting };
