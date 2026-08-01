/**
 * Database configuration loaded from environment variables.
 * @module config/database
 */

const databaseConfig = Object.freeze({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  name: process.env.DB_NAME || 'seco_ai',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
});

module.exports = { databaseConfig };
