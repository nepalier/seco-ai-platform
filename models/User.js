/** Parameterized MySQL user-management model. @module models/User */
'use strict';

const { getPool } = require('../config/database');
const USER_COLUMNS = `u.id,u.name,u.email,u.status,u.role_id,u.created_at,u.updated_at,
  r.name AS role_name,r.slug AS role_slug`;

/** Escape LIKE wildcard characters while retaining parameter binding. */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

class User {
  static get pool() { return getPool(); }

  /** Return a filtered, paginated user list and total count. */
  static async paginate({ page = 1, limit = 20, search = '' } = {}) {
    const conditions = [];
    const parameters = [];
    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      conditions.push('(u.name LIKE ? OR u.email LIKE ? OR r.name LIKE ?)');
      parameters.push(pattern, pattern, pattern);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;
    const [rows] = await this.pool.execute(
      `SELECT ${USER_COLUMNS} FROM users u INNER JOIN roles r ON r.id=u.role_id
       ${where} ORDER BY u.id DESC LIMIT ? OFFSET ?`,
      [...parameters, limit, offset]
    );
    const [counts] = await this.pool.execute(
      `SELECT COUNT(*) AS total FROM users u INNER JOIN roles r ON r.id=u.role_id ${where}`,
      parameters
    );
    return { users: rows, total: Number(counts[0].total) };
  }

  /** Find one user with role information. */
  static async findById(id) {
    const [rows] = await this.pool.execute(
      `SELECT ${USER_COLUMNS} FROM users u INNER JOIN roles r ON r.id=u.role_id
       WHERE u.id=? LIMIT 1`, [id]
    );
    return rows[0] || null;
  }

  /** Return roles assignable through the dashboard. */
  static async roles() {
    const [rows] = await this.pool.execute(
      `SELECT id,name,slug FROM roles
       WHERE slug IN ('administrator','manager','support','customer') ORDER BY id`
    );
    return rows;
  }

  /** Confirm an assignable role exists. */
  static async roleExists(roleId) {
    const [rows] = await this.pool.execute(
      `SELECT id FROM roles WHERE id=?
       AND slug IN ('administrator','manager','support','customer') LIMIT 1`, [roleId]
    );
    return rows.length > 0;
  }

  /** Confirm email uniqueness, optionally excluding an existing user. */
  static async emailExists(email, excludeId = null) {
    const sql = excludeId
      ? 'SELECT id FROM users WHERE email=? AND id<>? LIMIT 1'
      : 'SELECT id FROM users WHERE email=? LIMIT 1';
    const [rows] = await this.pool.execute(sql, excludeId ? [email, excludeId] : [email]);
    return rows.length > 0;
  }

  /** Create a user with a pre-hashed password. */
  static async create({ name, email, passwordHash, roleId, status = 'active' }) {
    const [result] = await this.pool.execute(
      'INSERT INTO users(name,email,password_hash,role_id,status) VALUES(?,?,?,?,?)',
      [name, email, passwordHash, roleId, status]
    );
    return this.findById(result.insertId);
  }

  /** Update allowed user fields and optionally replace the password hash. */
  static async update(id, { name, email, roleId, status, passwordHash }) {
    const fields = ['name=?', 'email=?', 'role_id=?', 'status=?'];
    const values = [name, email, roleId, status];
    if (passwordHash) { fields.push('password_hash=?'); values.push(passwordHash); }
    const [result] = await this.pool.execute(
      `UPDATE users SET ${fields.join(',')} WHERE id=?`, [...values, id]
    );
    return result.affectedRows ? this.findById(id) : null;
  }

  /** Permanently delete a user. */
  static async delete(id) {
    const [result] = await this.pool.execute('DELETE FROM users WHERE id=?', [id]);
    return result.affectedRows > 0;
  }
}

module.exports = { User };
