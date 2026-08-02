/**
 * Production-ready MySQL connection pool for the SECO AI Platform.
 * Uses mysql2/promise with environment-driven configuration and
 * structured logging for cPanel-compatible Node.js hosting.
 * @module config/database
 */

const mysql = require('mysql2/promise');
const { logger } = require('./logger');

const databaseConfig = Object.freeze({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'seco_ai',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  socketPath: process.env.DB_SOCKET_PATH || undefined,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  waitForConnections: true,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT || 0),
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT || 15000),
  charset: process.env.DB_CHARSET || 'utf8mb4',
  multipleStatements: false,
  timezone: process.env.DB_TIMEZONE || 'Z',
});

let pool = mysql.createPool(databaseConfig);

function attachPoolListeners(currentPool) {
  currentPool.on('connection', (connection) => {
    logger.info({
      event: 'mysql_connection_acquired',
      threadId: connection.threadId,
      host: databaseConfig.host,
      database: databaseConfig.database,
    });
  });

  currentPool.on('error', (error) => {
    logger.error({
      event: 'mysql_pool_error',
      code: error.code,
      message: error.message,
      sqlState: error.sqlState,
      fatal: error.fatal,
      stack: error.stack,
    });

    if (
      error.code === 'PROTOCOL_CONNECTION_LOST' ||
      error.code === 'ECONNRESET' ||
      error.code === 'ETIMEDOUT' ||
      error.code === 'ECONNREFUSED'
    ) {
      logger.warn({
        event: 'mysql_pool_reconnect_scheduled',
        code: error.code,
        host: databaseConfig.host,
        database: databaseConfig.database,
      });

      currentPool.end().catch(() => {});
      pool = mysql.createPool(databaseConfig);
      attachPoolListeners(pool);
    }
  });
}

attachPoolListeners(pool);

async function testConnection() {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    const isHealthy = Number(rows?.[0]?.ok) === 1;

    logger.info({
      event: 'mysql_connection_test',
      healthy: isHealthy,
      host: databaseConfig.host,
      database: databaseConfig.database,
    });

    return isHealthy;
  } catch (error) {
    logger.error({
      event: 'mysql_connection_test_failed',
      code: error.code,
      message: error.message,
      stack: error.stack,
    });
    return false;
  }
}

module.exports = {
  databaseConfig,
  pool,
  testConnection,
  getPool: () => pool,
};
