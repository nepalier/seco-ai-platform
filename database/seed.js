/** Idempotent role and administrator seed runner. @module database/seed */
require('dotenv').config({ quiet: true });

const bcrypt = require('bcrypt');
const { getPool, databaseConfig } = require('../config/database');

/** Return a useful message for Error and AggregateError instances. */
function describeError(error) {
  const nested = Array.isArray(error?.errors)
    ? error.errors.map((item) => item.message || item.code).filter(Boolean).join('; ')
    : '';
  return [error?.code, error?.message || nested].filter(Boolean).join(': ') || String(error);
}

/** Seed roles and the initial administrator in one transaction. */
async function seed() {
  const pool = getPool();
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const roles = [
      ['Administrator', 'administrator', 'Full platform access'],
      ['Support', 'support', 'Customer support access'],
      ['Manager', 'manager', 'User and operational management'],
      ['Customer', 'customer', 'Standard customer access'],
    ];

    for (const role of roles) {
      await connection.execute(
        `INSERT INTO roles (name, slug, description) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
        role
      );
    }

    const [roleRows] = await connection.execute(
      'SELECT id FROM roles WHERE slug = ? LIMIT 1',
      ['administrator']
    );
    const passwordHash = await bcrypt.hash('Admin@123', Number(process.env.BCRYPT_ROUNDS || 12));

    await connection.execute(
      `INSERT INTO users (name, email, password_hash, role_id, status) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), role_id = VALUES(role_id), status = VALUES(status)`,
      ['Administrator', 'admin@seco.com.np', passwordHash, roleRows[0].id, 'active']
    );

    await connection.commit();
    console.log('Roles and default administrator seeded.');
  } catch (error) {
    if (connection) await connection.rollback();
    throw error;
  } finally {
    if (connection) connection.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error(`Seed failed: ${describeError(error)}`);
  if (error?.code === 'ECONNREFUSED') {
    console.error(`MySQL is not accepting connections at ${databaseConfig.host}:${databaseConfig.port}. Start MySQL or correct DB_HOST and DB_PORT in .env.`);
  }
  process.exitCode = 1;
});
