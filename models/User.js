/**
 * User model definition.
 * @module models/User
 */

class User {
  constructor({ id, name, email, role = 'user' }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;
  }
}

module.exports = { User };
