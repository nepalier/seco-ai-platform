/** Customer-chat visitor model. @module models/Visitor */
const { getPool } = require('../config/database');
class Visitor {
  /** Create or update an anonymous visitor. */
  static async upsert({ uuid, ip, browser, platform, language }) {
    await getPool().execute(
      `INSERT INTO visitors (uuid, ip, browser, platform, language) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE ip=VALUES(ip), browser=VALUES(browser), platform=VALUES(platform), language=VALUES(language)`,
      [uuid, ip || null, browser || null, platform || null, language || null]
    );
    const [rows] = await getPool().execute('SELECT id, uuid FROM visitors WHERE uuid=? LIMIT 1', [uuid]);
    return rows[0];
  }
}
module.exports = { Visitor };
